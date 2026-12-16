<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Exceptions\PurchaseException;
use App\Models\Business;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\User;
use App\Services\PurchaseService;
use App\Services\StockService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

/**
 * API pembelian: draft, selesaikan, batalkan (PO-01 s.d. PO-12), validasi, hak akses,
 * isolasi tenant, filter daftar, dan atomisitas transaksi.
 */
class PurchaseOrderTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        // 03.00 UTC = 10.00 WIB, 16 Desember 2026.
        $this->travelTo(Carbon::parse('2026-12-16 03:00:00', 'UTC'));
        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    /** PO-01 */
    public function test_owner_creates_draft_with_server_calculated_total_and_stock_unchanged(): void
    {
        $supplier = Supplier::factory()->for($this->business)->create(['name' => 'CV Sumber Pangan']);
        $rice = $this->productWithStock(20, ['purchase_price' => 68000]);
        $eggs = $this->productWithStock(12.5, ['purchase_price' => 27000]);

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/purchase-orders', $this->payload([
                $this->item($rice, 10, 68500),
                $this->item($eggs, '2.5', '1333.33'), // 3333,325 dibulatkan menjadi 3333,33
            ], [
                'supplier_id' => $supplier->id,
                'notes' => 'Belanja mingguan',
                'status' => 'completed',
                'total_amount' => 1,
            ]))
            ->assertCreated()
            ->assertJsonPath('message', 'Pembelian berhasil disimpan sebagai draft.')
            ->assertJsonPath('data.po_number', 'PO-202612-0001')
            ->assertJsonPath('data.status.value', 'draft')
            ->assertJsonPath('data.supplier.name', 'CV Sumber Pangan')
            ->assertJsonPath('data.notes', 'Belanja mingguan')
            ->assertJsonPath('data.items.0.subtotal', '685000.00')
            ->assertJsonPath('data.items.1.subtotal', '3333.33')
            ->assertJsonPath('data.total_amount', '688333.33')
            ->assertJsonPath('data.created_by.id', $this->owner->id)
            ->assertJsonPath('data.completed_at', null);

        $this->assertSame('20.00', $rice->fresh()->current_stock);
        $this->assertSame('12.50', $eggs->fresh()->current_stock);
        $this->assertDatabaseMissing('stock_movements', ['type' => 'purchase']);
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'purchase.created',
            'subject_id' => $response->json('data.id'),
        ]);
    }

    /** PO-08, P-1 */
    public function test_supplier_is_optional_but_must_be_an_active_supplier_of_own_business(): void
    {
        $product = $this->productWithStock(0);
        $archived = Supplier::factory()->for($this->business)->create();
        $archived->delete();
        $foreign = Supplier::factory()->create();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', $this->payload([$this->item($product, 1, 1000)]))
            ->assertCreated()
            ->assertJsonPath('data.supplier', null);

        foreach ([$archived, $foreign] as $supplier) {
            $this->withToken($token)
                ->postJson('/api/v1/purchase-orders', $this->payload(
                    [$this->item($product, 1, 1000)],
                    ['supplier_id' => $supplier->id],
                ))
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['supplier_id' => 'Supplier tidak ditemukan atau sudah diarsipkan.']);
        }
    }

    /** PO-09, P-2 */
    public function test_po_numbers_are_sequential_per_business_and_month_in_business_timezone(): void
    {
        $product = $this->productWithStock(0);
        $items = [$this->item($product, 1, 1000)];

        $first = $this->createDraft($items);
        $second = $this->createDraft($items);

        $this->assertSame('PO-202612-0001', PurchaseOrder::find($first)->po_number);
        $this->assertSame('PO-202612-0002', PurchaseOrder::find($second)->po_number);

        // Toko lain memulai nomor urutnya sendiri.
        $otherBusiness = Business::factory()->create();
        $otherProduct = Product::factory()->for($otherBusiness)->create();
        $this->forgetLogin();

        $this->withToken($this->tokenFor($otherBusiness->owner))
            ->postJson('/api/v1/purchase-orders', $this->payload([$this->item($otherProduct, 1, 1000)]))
            ->assertJsonPath('data.po_number', 'PO-202612-0001');

        // 31 Des 18.00 UTC = 1 Jan 01.00 WIB: sudah bulan baru menurut zona waktu toko.
        $this->travelTo(Carbon::parse('2026-12-31 18:00:00', 'UTC'));
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/purchase-orders', $this->payload($items, ['purchase_date' => '2027-01-01']))
            ->assertJsonPath('data.po_number', 'PO-202701-0001');
    }

    /** PO-02, P-4, P-5, P-6 */
    public function test_completing_draft_adds_stock_and_updates_purchase_price(): void
    {
        $rice = $this->productWithStock(20, ['purchase_price' => 68000]);
        $bag = $this->productWithStock(0, ['purchase_price' => 8000]);
        $id = $this->createDraft([
            $this->item($rice, 10, 70000),
            $this->item($bag, 5, 0), // gratis dari supplier: harga beli acuan tidak diubah
        ], ['purchase_date' => '2026-12-14']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/purchase-orders/{$id}/complete")
            ->assertOk()
            ->assertJsonPath('message', 'Pembelian berhasil diselesaikan. Stok sudah bertambah.')
            ->assertJsonPath('data.status.value', 'completed')
            ->assertJsonPath('data.completed_by.id', $this->owner->id);

        $this->assertSame('30.00', $rice->fresh()->current_stock);
        $this->assertSame('5.00', $bag->fresh()->current_stock);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $rice->id,
            'type' => 'purchase',
            'purchase_order_id' => $id,
            'quantity_change' => 10,
            'stock_before' => 20,
            'stock_after' => 30,
            'movement_date' => '2026-12-14',
            'created_by' => $this->owner->id,
        ]);
        $this->assertSame('70000.00', $rice->fresh()->purchase_price);
        $this->assertSame('8000.00', $bag->fresh()->purchase_price);
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'product.purchase_price_updated',
            'subject_id' => $rice->id,
        ]);
        $this->assertDatabaseHas('activity_logs', ['action' => 'purchase.completed', 'subject_id' => $id]);
    }

    /** PO-03 */
    public function test_completing_twice_is_rejected_and_stock_is_added_once(): void
    {
        $product = $this->productWithStock(5);
        $id = $this->createDraft([$this->item($product, 10, 1000)]);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)->postJson("/api/v1/purchase-orders/{$id}/complete")->assertOk();

        $this->withToken($token)
            ->postJson("/api/v1/purchase-orders/{$id}/complete")
            ->assertConflict()
            ->assertExactJson(['message' => 'Pembelian PO-202612-0001 sudah selesai sehingga tidak dapat diubah.']);

        $this->assertSame('15.00', $product->fresh()->current_stock);
        $this->assertSame(1, StockMovement::where('purchase_order_id', $id)->count());
    }

    /** PO-04 */
    public function test_completed_or_cancelled_purchase_cannot_be_edited(): void
    {
        $product = $this->productWithStock(0);
        $completed = $this->createDraft([$this->item($product, 1, 1000)], ['complete' => true]);
        $cancelled = $this->createDraft([$this->item($product, 1, 1000)]);
        $token = $this->tokenFor($this->owner);
        $this->withToken($token)->postJson("/api/v1/purchase-orders/{$cancelled}/cancel")->assertOk();

        foreach ([$completed => 'selesai', $cancelled => 'dibatalkan'] as $id => $status) {
            $number = PurchaseOrder::find($id)->po_number;

            $this->withToken($token)
                ->putJson("/api/v1/purchase-orders/{$id}", $this->payload([$this->item($product, 99, 1000)]))
                ->assertConflict()
                ->assertJsonPath('message', "Pembelian {$number} sudah {$status} sehingga tidak dapat diubah.");
        }

        $this->assertSame('1.00', $product->fresh()->current_stock);
    }

    /** P-9: draft diubah, lalu diubah sekaligus diselesaikan. */
    public function test_draft_update_replaces_items_and_can_complete_in_one_request(): void
    {
        $supplier = Supplier::factory()->for($this->business)->create();
        $rice = $this->productWithStock(0);
        $sugar = $this->productWithStock(0);
        $oil = $this->productWithStock(0);
        $id = $this->createDraft(
            [$this->item($rice, 1, 1000), $this->item($sugar, 2, 500)],
            ['supplier_id' => $supplier->id],
        );
        $token = $this->tokenFor($this->owner);

        // Kolom opsional yang tidak dikirim (supplier_id, notes) ikut dikosongkan.
        $this->withToken($token)
            ->putJson("/api/v1/purchase-orders/{$id}", [
                'purchase_date' => '2026-12-15',
                'items' => [$this->item($oil, 3, 2500), $this->item($rice, 2, 1000)],
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Draft pembelian berhasil diperbarui.')
            ->assertJsonPath('data.po_number', 'PO-202612-0001')
            ->assertJsonPath('data.supplier', null)
            ->assertJsonPath('data.purchase_date', '2026-12-15')
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.0.product.id', $oil->id)
            ->assertJsonPath('data.total_amount', '9500.00');

        $this->assertDatabaseMissing('purchase_order_items', ['purchase_order_id' => $id, 'product_id' => $sugar->id]);
        $this->assertSame('0.00', $rice->fresh()->current_stock);

        $this->withToken($token)
            ->putJson("/api/v1/purchase-orders/{$id}", [
                'purchase_date' => '2026-12-15',
                'items' => [$this->item($oil, 4, 2500)],
                'complete' => true,
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Pembelian berhasil diperbarui dan diselesaikan. Stok sudah bertambah.')
            ->assertJsonPath('data.status.value', 'completed');

        $this->assertSame('4.00', $oil->fresh()->current_stock);
        $this->assertSame('0.00', $rice->fresh()->current_stock);
    }

    /** PO-12, P-9 */
    public function test_save_and_complete_is_idempotent(): void
    {
        $product = $this->productWithStock(4);
        $token = $this->tokenFor($this->owner);
        $payload = $this->payload([$this->item($product, 6, 33000)], ['complete' => true]);

        $first = $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', $payload)
            ->assertCreated()
            ->assertJsonPath('message', 'Pembelian berhasil disimpan dan diselesaikan. Stok sudah bertambah.')
            ->assertJsonPath('data.status.value', 'completed');

        // Kiriman ulang, mis. koneksi putus setelah server menyimpan.
        $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', $payload)
            ->assertOk()
            ->assertJsonPath('message', 'Pembelian ini sudah tersimpan sebelumnya.')
            ->assertJsonPath('data.id', $first->json('data.id'));

        $this->assertSame(1, PurchaseOrder::count());
        $this->assertSame('10.00', $product->fresh()->current_stock);
        $this->assertSame(1, StockMovement::where('type', 'purchase')->count());
    }

    /** PO-05 */
    public function test_admin_cancels_draft_without_changing_stock(): void
    {
        $product = $this->productWithStock(5);
        $id = $this->createDraft([$this->item($product, 10, 1000)]);
        $this->forgetLogin();
        $admin = $this->createMember($this->business, BusinessRole::Admin);
        $token = $this->tokenFor($admin);

        $this->withToken($token)
            ->postJson("/api/v1/purchase-orders/{$id}/cancel")
            ->assertOk()
            ->assertJsonPath('message', 'Pembelian berhasil dibatalkan.')
            ->assertJsonPath('data.status.value', 'cancelled')
            ->assertJsonPath('data.cancelled_by.id', $admin->id)
            ->assertJsonPath('data.cancel_reason', null);

        $this->withToken($token)
            ->postJson("/api/v1/purchase-orders/{$id}/cancel")
            ->assertConflict()
            ->assertExactJson(['message' => 'Pembelian PO-202612-0001 sudah dibatalkan sebelumnya.']);

        $this->withToken($token)
            ->postJson("/api/v1/purchase-orders/{$id}/complete")
            ->assertConflict();

        $this->assertSame('5.00', $product->fresh()->current_stock);
        $this->assertDatabaseCount('stock_movements', 1); // hanya stok awal
    }

    /** PO-06, P-7 */
    public function test_owner_cancels_completed_purchase_and_stock_is_reversed(): void
    {
        $rice = $this->productWithStock(20);
        $sugar = $this->productWithStock(0);
        $id = $this->createDraft(
            [$this->item($rice, 10, 70000), $this->item($sugar, 5, 15000)],
            ['complete' => true],
        );

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/purchase-orders/{$id}/cancel", ['reason' => 'Barang dikembalikan ke supplier'])
            ->assertOk()
            ->assertJsonPath('message', 'Pembelian berhasil dibatalkan. Stok sudah dikembalikan.')
            ->assertJsonPath('data.status.value', 'cancelled')
            ->assertJsonPath('data.cancel_reason', 'Barang dikembalikan ke supplier');

        $this->assertSame('20.00', $rice->fresh()->current_stock);
        $this->assertSame('0.00', $sugar->fresh()->current_stock);
        // Pergerakan asli tetap ada; pembalikannya menunjuk ke pembelian yang sama.
        $this->assertSame(2, StockMovement::where('purchase_order_id', $id)->where('type', 'purchase')->count());
        $this->assertDatabaseHas('stock_movements', [
            'purchase_order_id' => $id,
            'product_id' => $rice->id,
            'type' => 'reversal',
            'quantity_change' => -10,
            'notes' => 'Barang dikembalikan ke supplier',
        ]);
        $this->assertDatabaseHas('activity_logs', ['action' => 'purchase.cancelled', 'subject_id' => $id]);
    }

    /** PO-07 */
    public function test_cancelling_completed_purchase_is_rejected_when_stock_was_used(): void
    {
        // Gula diproses lebih dulu (id lebih kecil) untuk membuktikan pembaliknya ikut dibatalkan.
        $sugar = $this->productWithStock(0);
        $tea = $this->productWithStock(0, ['name' => 'Teh Botol 350 ml', 'unit' => 'pcs']);
        $id = $this->createDraft(
            [$this->item($tea, 24, 3500), $this->item($sugar, 5, 15000)],
            ['complete' => true],
        );
        app(StockService::class)->record($tea, MovementType::Out, -20, ['created_by' => $this->owner->id]);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/purchase-orders/{$id}/cancel", ['reason' => 'Salah input'])
            ->assertUnprocessable()
            ->assertExactJson([
                'message' => 'Transaksi tidak dapat dibatalkan karena stok Teh Botol 350 ml tinggal 4 pcs '
                    .'sehingga akan menjadi minus.',
            ]);

        $this->assertSame('completed', PurchaseOrder::find($id)->status->value);
        $this->assertSame('5.00', $sugar->fresh()->current_stock);
        $this->assertDatabaseMissing('stock_movements', ['type' => 'reversal']);
    }

    /** PO-10, P-7 */
    public function test_only_owner_can_cancel_completed_purchase_and_reason_is_required(): void
    {
        $product = $this->productWithStock(0);
        $id = $this->createDraft([$this->item($product, 3, 1000)], ['complete' => true]);
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->createMember($this->business, BusinessRole::Admin)))
            ->postJson("/api/v1/purchase-orders/{$id}/cancel", ['reason' => 'Salah input'])
            ->assertForbidden();

        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/purchase-orders/{$id}/cancel", ['reason' => '   '])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['reason' => 'Alasan pembatalan wajib diisi.']);

        $this->assertSame('completed', PurchaseOrder::find($id)->status->value);
        $this->assertSame('3.00', $product->fresh()->current_stock);
    }

    /** Status dapat berubah sejak controller membaca data, jadi service memeriksa ulang setelah mengunci. */
    public function test_service_rechecks_cancel_rules_after_locking(): void
    {
        $product = $this->productWithStock(0);
        $id = $this->createDraft([$this->item($product, 1, 1000)], ['complete' => true]);
        $purchase = PurchaseOrder::find($id);
        $purchaseService = app(PurchaseService::class);

        $this->assertThrows(
            fn () => $purchaseService->cancel($purchase, 'Salah input', canCancelCompleted: false),
            AuthorizationException::class,
        );
        $this->assertThrows(
            fn () => $purchaseService->cancel($purchase, null, canCancelCompleted: true),
            PurchaseException::class,
            'Alasan pembatalan wajib diisi untuk pembelian yang sudah selesai.',
        );

        $this->assertSame('completed', $purchase->fresh()->status->value);
        $this->assertSame('1.00', $product->fresh()->current_stock);
    }

    /** PO-11, P-5 */
    public function test_completion_is_rejected_when_product_became_inactive_or_archived(): void
    {
        $available = $this->productWithStock(0);
        $inactive = $this->productWithStock(0, ['name' => 'Gula Pasir 1 kg']);
        $archived = $this->productWithStock(0, ['name' => 'Kopi Bubuk']);
        $id = $this->createDraft([
            $this->item($available, 1, 1000),
            $this->item($inactive, 1, 1000),
            $this->item($archived, 1, 1000),
        ]);
        $inactive->update(['is_active' => false]);
        $archived->delete();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/purchase-orders/{$id}/complete")
            ->assertUnprocessable()
            ->assertExactJson([
                'message' => 'Produk berikut sudah nonaktif atau diarsipkan: Gula Pasir 1 kg, Kopi Bubuk. '
                    .'Ubah draft untuk mengganti atau menghapusnya.',
            ]);

        $this->assertSame('draft', PurchaseOrder::find($id)->status->value);
        $this->assertSame('0.00', $available->fresh()->current_stock);
        $this->assertDatabaseMissing('stock_movements', ['type' => 'purchase']);
    }

    /** P-3, P-4 */
    public function test_invalid_purchase_input_is_rejected(): void
    {
        $product = $this->productWithStock(0);
        $inactive = $this->productWithStock(0, ['is_active' => false]);
        $foreign = Product::factory()->create();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'purchase_date',
                'items' => 'Tambahkan minimal satu barang.',
                'idempotency_key',
            ]);

        $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', $this->payload([
                $this->item($product, 0, -1),
                $this->item($product, '1.255', '10.555'),
                $this->item($inactive, 1, 1000),
                $this->item($foreign, 1, 1000),
            ], ['purchase_date' => '2026-12-17']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'purchase_date' => 'Tanggal pembelian tidak boleh melewati hari ini.',
                'items.0.quantity' => 'Jumlah harus lebih besar dari 0.',
                'items.0.unit_price' => 'Harga satuan minimal bernilai 0.',
                'items.1.product_id' => 'Produk ini sudah ada di daftar barang.',
                'items.1.quantity' => 'Jumlah maksimal memiliki 2 angka di belakang koma.',
                'items.1.unit_price' => 'Harga satuan maksimal memiliki 2 angka di belakang koma.',
                'items.2.product_id' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
                'items.3.product_id' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
            ]);

        $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', $this->payload(
                array_fill(0, 101, $this->item($product, 1, 1000)),
                ['purchase_date' => '2026-11-15'],
            ))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'items' => 'Satu pembelian berisi paling banyak 100 barang.',
                'purchase_date' => 'Tanggal pembelian paling lama 30 hari ke belakang.',
            ]);

        // Setiap baris valid, tetapi totalnya melebihi kolom DECIMAL(15,2).
        $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', $this->payload([
                $this->item($product, '9999999999.99', '9999999999999.99'),
            ]))
            ->assertUnprocessable()
            ->assertExactJson(['message' => 'Total pembelian melebihi batas yang dapat disimpan.']);

        $this->assertDatabaseCount('purchase_orders', 0);
    }

    /** MT */
    public function test_purchases_of_another_business_cannot_be_accessed(): void
    {
        $otherBusiness = Business::factory()->create();
        $otherProduct = Product::factory()->for($otherBusiness)->create();
        $foreignId = $this->withToken($this->tokenFor($otherBusiness->owner))
            ->postJson('/api/v1/purchase-orders', $this->payload([$this->item($otherProduct, 5, 1000)]))
            ->assertCreated()
            ->json('data.id');

        $this->forgetLogin();
        $product = $this->productWithStock(0);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)->getJson('/api/v1/purchase-orders')->assertOk()->assertJsonCount(0, 'data');
        $this->withToken($token)->getJson("/api/v1/purchase-orders/{$foreignId}")->assertNotFound();
        $this->withToken($token)
            ->putJson("/api/v1/purchase-orders/{$foreignId}", $this->payload([$this->item($product, 1, 1000)]))
            ->assertNotFound();
        $this->withToken($token)->postJson("/api/v1/purchase-orders/{$foreignId}/complete")->assertNotFound();
        $this->withToken($token)->postJson("/api/v1/purchase-orders/{$foreignId}/cancel")->assertNotFound();

        $this->assertSame('draft', PurchaseOrder::find($foreignId)->status->value);
        $this->assertSame('0.00', $otherProduct->fresh()->current_stock);
    }

    public function test_staff_cannot_access_purchases(): void
    {
        $product = $this->productWithStock(0);
        $id = $this->createDraft([$this->item($product, 1, 1000)]);
        $this->forgetLogin();
        $token = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($token)->getJson('/api/v1/purchase-orders')->assertForbidden();
        $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', $this->payload([$this->item($product, 1, 1000)]))
            ->assertForbidden();
        $this->withToken($token)->postJson("/api/v1/purchase-orders/{$id}/complete")->assertForbidden();

        $this->assertSame(1, PurchaseOrder::count());
        $this->assertSame('0.00', $product->fresh()->current_stock);
    }

    /** P-10 */
    public function test_list_can_be_filtered_by_status_supplier_and_search(): void
    {
        $pangan = Supplier::factory()->for($this->business)->create(['name' => 'CV Sumber Pangan']);
        $segar = Supplier::factory()->for($this->business)->create(['name' => 'PT Segar Minuman']);
        $product = $this->productWithStock(0);
        $items = [$this->item($product, 1, 1000)];

        $first = $this->createDraft($items, ['supplier_id' => $pangan->id, 'purchase_date' => '2026-12-10']);
        $second = $this->createDraft(
            $items,
            ['supplier_id' => $segar->id, 'purchase_date' => '2026-12-15', 'complete' => true],
        );
        $third = $this->createDraft($items, ['purchase_date' => '2026-12-12']);
        $pangan->delete(); // supplier arsip tetap tampil dan bisa dicari di riwayat
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->getJson('/api/v1/purchase-orders')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('data.0.id', $second)
            ->assertJsonPath('data.1.id', $third)
            ->assertJsonPath('data.2.id', $first)
            ->assertJsonPath('data.0.items_count', 1)
            ->assertJsonPath('data.1.supplier', null)
            ->assertJsonPath('data.2.supplier.is_archived', true);

        $this->withToken($token)->getJson('/api/v1/purchase-orders?status=draft')->assertJsonCount(2, 'data');
        $this->withToken($token)
            ->getJson("/api/v1/purchase-orders?supplier_id={$segar->id}")
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $second);
        $this->withToken($token)
            ->getJson('/api/v1/purchase-orders?search=pangan')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $first);
        $this->withToken($token)
            ->getJson('/api/v1/purchase-orders?search=0003')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $third);
        $this->withToken($token)->getJson('/api/v1/purchase-orders?status=unknown')->assertUnprocessable();
    }

    public function test_failed_completion_rolls_back_all_changes(): void
    {
        $rice = $this->productWithStock(20, ['purchase_price' => 68000]);
        $sugar = $this->productWithStock(40);
        $id = $this->createDraft([$this->item($rice, 10, 70000), $this->item($sugar, 5, 16000)]);

        // Simulasi gangguan database saat barang kedua dicatat ke riwayat stok.
        $saved = 0;
        StockMovement::creating(function () use (&$saved) {
            if (++$saved === 2) {
                throw new RuntimeException('Gagal mencatat stok.');
            }
        });
        $this->withoutExceptionHandling();

        $this->assertThrows(
            fn () => $this->withToken($this->tokenFor($this->owner))
                ->postJson("/api/v1/purchase-orders/{$id}/complete"),
            RuntimeException::class,
        );

        $this->assertSame('draft', PurchaseOrder::find($id)->status->value);
        $this->assertSame('20.00', $rice->fresh()->current_stock);
        $this->assertSame('68000.00', $rice->fresh()->purchase_price);
        $this->assertDatabaseMissing('stock_movements', ['type' => 'purchase']);
    }

    /** Produk aktif milik bisnis uji; stok awal dicatat lewat StockService agar riwayatnya konsisten. */
    private function productWithStock(int|float $stock, array $attributes = []): Product
    {
        $product = Product::factory()->for($this->business)->create($attributes);

        if ($stock > 0) {
            app(StockService::class)->record($product, MovementType::Initial, $stock, [
                'created_by' => $this->owner->id,
            ]);
        }

        return $product->refresh();
    }

    private function item(Product $product, int|float|string $quantity, int|float|string $unitPrice): array
    {
        return ['product_id' => $product->id, 'quantity' => $quantity, 'unit_price' => $unitPrice];
    }

    /** Data pembelian valid; $overrides menimpa atau menambah field. */
    private function payload(array $items, array $overrides = []): array
    {
        return [
            'supplier_id' => null,
            'purchase_date' => '2026-12-16',
            'notes' => null,
            'items' => $items,
            'idempotency_key' => (string) Str::uuid(),
            ...$overrides,
        ];
    }

    /** Membuat pembelian lewat API sebagai owner dan mengembalikan id-nya. */
    private function createDraft(array $items, array $overrides = []): int
    {
        return $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/purchase-orders', $this->payload($items, $overrides))
            ->assertCreated()
            ->json('data.id');
    }
}
