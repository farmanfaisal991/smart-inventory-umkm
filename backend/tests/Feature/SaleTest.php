<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\Business;
use App\Models\Product;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\User;
use App\Services\SaleService;
use App\Services\StockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Tests\TestCase;

/**
 * API penjualan: simpan nota, batalkan, penomoran, hak akses staff, isolasi tenant,
 * filter daftar, perkiraan laba, dan atomisitas transaksi.
 * Dua penjualan bersamaan atas stok terakhir tidak dapat diuji di sini (satu proses);
 * skenario itu diuji dengan dua request paralel ke server.
 */
class SaleTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        // 03.00 UTC = 10.00 WIB, 18 Desember 2026.
        $this->travelTo(Carbon::parse('2026-12-18 03:00:00', 'UTC'));
        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    public function test_sale_reduces_stock_of_every_item_and_records_sale_movements(): void
    {
        $rice = $this->productWithStock(20, ['purchase_price' => 68000, 'selling_price' => 75000]);
        $eggs = $this->productWithStock(12.5, ['purchase_price' => 27000, 'selling_price' => 30000]);

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->payload([
                $this->item($rice, 3, 76000), // harga di nota boleh berbeda dari harga jual produk
                $this->item($eggs, '2.5', '30000'),
            ], [
                'sale_date' => '2026-12-17',
                'customer_name' => 'Bu Sari',
                'notes' => 'Bayar tunai',
                'status' => 'cancelled',
                'total_amount' => 1,
            ]))
            ->assertCreated()
            ->assertJsonPath('message', 'Penjualan berhasil disimpan. Stok sudah berkurang.')
            // Nomor mengikuti tanggal nota dicatat, bukan tanggal penjualan.
            ->assertJsonPath('data.sale_number', 'PJ-20261218-0001')
            ->assertJsonPath('data.sale_date', '2026-12-17')
            ->assertJsonPath('data.status.value', 'completed')
            ->assertJsonPath('data.customer_name', 'Bu Sari')
            ->assertJsonPath('data.notes', 'Bayar tunai')
            ->assertJsonPath('data.items.0.subtotal', '228000.00')
            ->assertJsonPath('data.items.0.unit_cost', '68000.00')
            ->assertJsonPath('data.items.1.subtotal', '75000.00')
            ->assertJsonPath('data.total_amount', '303000.00')
            // 303.000 - (3 x 68.000 + 2,5 x 27.000) = 303.000 - 271.500
            ->assertJsonPath('data.estimated_profit', '31500.00')
            ->assertJsonPath('data.created_by.id', $this->owner->id)
            ->assertJsonPath('data.cancelled_at', null);

        $id = $response->json('data.id');
        $this->assertSame('17.00', $rice->fresh()->current_stock);
        $this->assertSame('10.00', $eggs->fresh()->current_stock);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $rice->id,
            'type' => 'sale',
            'sale_id' => $id,
            'quantity_change' => -3,
            'stock_before' => 20,
            'stock_after' => 17,
            'movement_date' => '2026-12-17',
            'created_by' => $this->owner->id,
        ]);
        $this->assertSame(2, StockMovement::where('sale_id', $id)->where('type', 'sale')->count());
        // Harga di nota tidak mengubah harga jual produk.
        $this->assertSame('75000.00', $rice->fresh()->selling_price);
        $this->assertDatabaseHas('activity_logs', ['action' => 'sale.created', 'subject_id' => $id]);
    }

    public function test_whole_sale_is_rejected_when_any_item_lacks_stock(): void
    {
        $rice = $this->productWithStock(20);
        $sugar = $this->productWithStock(2, ['name' => 'Gula Pasir 1 kg', 'unit' => 'kg']);
        $oil = $this->productWithStock('0.5', ['name' => 'Minyak Goreng 2 L', 'unit' => 'pouch']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->payload([
                $this->item($rice, 5, 75000),
                $this->item($sugar, '2.5', 17000),
                $this->item($oil, 1, 36000),
            ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'items.1.quantity' => 'Stok Gula Pasir 1 kg tidak mencukupi. Sisa 2 kg.',
                'items.2.quantity' => 'Stok Minyak Goreng 2 L tidak mencukupi. Sisa 0,5 pouch.',
            ])
            ->assertJsonMissingValidationErrors(['items.0.quantity']);

        $this->assertDatabaseCount('sales', 0);
        $this->assertDatabaseCount('sale_items', 0);
        $this->assertSame('20.00', $rice->fresh()->current_stock);
        $this->assertDatabaseMissing('stock_movements', ['type' => 'sale']);
    }

    public function test_resending_the_same_idempotency_key_saves_the_sale_once(): void
    {
        $product = $this->productWithStock(10);
        $token = $this->tokenFor($this->owner);
        $payload = $this->payload([$this->item($product, 4, 5000)]);

        $first = $this->withToken($token)->postJson('/api/v1/sales', $payload)->assertCreated();

        // Kiriman ulang, mis. koneksi putus setelah server menyimpan.
        $this->withToken($token)
            ->postJson('/api/v1/sales', $payload)
            ->assertOk()
            ->assertJsonPath('message', 'Penjualan ini sudah tersimpan sebelumnya.')
            ->assertJsonPath('data.id', $first->json('data.id'));

        $this->assertSame(1, Sale::count());
        $this->assertSame('6.00', $product->fresh()->current_stock);
        $this->assertSame(1, StockMovement::where('type', 'sale')->count());
    }

    public function test_admin_cancels_sale_once_and_stock_is_returned(): void
    {
        $rice = $this->productWithStock(20);
        $sugar = $this->productWithStock(5);
        $id = $this->createSale([$this->item($rice, 3, 75000), $this->item($sugar, 5, 17000)]);
        $this->forgetLogin();
        $admin = $this->createMember($this->business, BusinessRole::Admin);
        $token = $this->tokenFor($admin);

        $this->withToken($token)
            ->postJson("/api/v1/sales/{$id}/cancel", ['reason' => 'Pembeli membatalkan pesanan'])
            ->assertOk()
            ->assertJsonPath('message', 'Penjualan berhasil dibatalkan. Stok sudah dikembalikan.')
            ->assertJsonPath('data.status.value', 'cancelled')
            ->assertJsonPath('data.cancelled_by.id', $admin->id)
            ->assertJsonPath('data.cancel_reason', 'Pembeli membatalkan pesanan');

        $this->assertSame('20.00', $rice->fresh()->current_stock);
        $this->assertSame('5.00', $sugar->fresh()->current_stock);
        // Pergerakan penjualan tetap ada; pembaliknya menunjuk ke pergerakan asal dan nota yang sama.
        $saleMovement = StockMovement::where('sale_id', $id)
            ->where('product_id', $rice->id)
            ->where('type', 'sale')
            ->sole();
        $this->assertDatabaseHas('stock_movements', [
            'sale_id' => $id,
            'product_id' => $rice->id,
            'type' => 'reversal',
            'quantity_change' => 3,
            'reversed_movement_id' => $saleMovement->id,
            'notes' => 'Pembeli membatalkan pesanan',
            'created_by' => $admin->id,
        ]);
        $this->assertDatabaseHas('activity_logs', ['action' => 'sale.cancelled', 'subject_id' => $id]);

        $this->withToken($token)
            ->postJson("/api/v1/sales/{$id}/cancel", ['reason' => 'Klik dua kali'])
            ->assertConflict()
            ->assertExactJson(['message' => 'Penjualan PJ-20261218-0001 sudah dibatalkan sebelumnya.']);

        $this->assertSame(2, StockMovement::where('sale_id', $id)->where('type', 'reversal')->count());
        $this->assertSame('20.00', $rice->fresh()->current_stock);
    }

    public function test_staff_records_sales_but_only_sees_own_and_cannot_cancel(): void
    {
        $product = $this->productWithStock(10, ['purchase_price' => 4000]);
        $ownerSale = $this->createSale([$this->item($product, 1, 5000)]);
        $this->forgetLogin();
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $token = $this->tokenFor($staff);

        $staffSale = $this->withToken($token)
            ->postJson('/api/v1/sales', $this->payload([$this->item($product, 2, 5000)]))
            ->assertCreated()
            ->assertJsonPath('data.created_by.id', $staff->id)
            ->assertJsonMissingPath('data.estimated_profit')
            ->assertJsonMissingPath('data.items.0.unit_cost')
            ->json('data.id');

        $this->withToken($token)
            ->getJson('/api/v1/sales')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $staffSale);
        $this->withToken($token)->getJson("/api/v1/sales/{$staffSale}")->assertOk();
        $this->withToken($token)->getJson("/api/v1/sales/{$ownerSale}")->assertNotFound();
        $this->withToken($token)
            ->postJson("/api/v1/sales/{$staffSale}/cancel", ['reason' => 'Salah input'])
            ->assertForbidden();

        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/sales')
            ->assertJsonPath('meta.total', 2);

        $this->assertSame('7.00', $product->fresh()->current_stock);
        $this->assertSame(0, Sale::where('status', 'cancelled')->count());
    }

    public function test_invalid_sale_input_is_rejected(): void
    {
        $product = $this->productWithStock(10);
        $inactive = $this->productWithStock(10, ['is_active' => false]);
        $archived = $this->productWithStock(0);
        $archived->delete();
        $foreign = $this->productWithStock(10, [], Business::factory()->create());
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson('/api/v1/sales', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'sale_date' => 'Tanggal penjualan wajib diisi.',
                'items' => 'Tambahkan minimal satu barang.',
                'idempotency_key' => 'Kode transaksi wajib diisi.',
            ]);

        $this->withToken($token)
            ->postJson('/api/v1/sales', $this->payload([
                $this->item($product, 0, -1),
                $this->item($product, '1.255', '10.555'),
                $this->item($inactive, 1, 1000),
                $this->item($archived, 1, 1000),
                $this->item($foreign, 1, 1000),
                ['product_id' => $product->id + 1000, 'quantity' => 1, 'unit_price' => null],
            ], [
                'sale_date' => '2026-12-19',
                'customer_name' => str_repeat('a', 101),
                'notes' => str_repeat('a', 256),
            ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'sale_date' => 'Tanggal penjualan tidak boleh melewati hari ini.',
                'customer_name' => 'Nama pembeli maksimal 100 karakter.',
                'notes' => 'Catatan maksimal 255 karakter.',
                'items.0.quantity' => 'Jumlah harus lebih besar dari 0.',
                'items.0.unit_price' => 'Harga jual minimal bernilai 0.',
                'items.1.product_id' => 'Produk ini sudah ada di daftar barang.',
                'items.1.quantity' => 'Jumlah maksimal memiliki 2 angka di belakang koma.',
                'items.1.unit_price' => 'Harga jual maksimal memiliki 2 angka di belakang koma.',
                'items.2.product_id' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
                'items.3.product_id' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
                'items.4.product_id' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
                'items.5.product_id' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
                'items.5.unit_price' => 'Harga jual wajib diisi.',
            ]);

        $this->withToken($token)
            ->postJson('/api/v1/sales', $this->payload(
                array_fill(0, 101, $this->item($product, 1, 1000)),
                ['sale_date' => '2026-11-17'],
            ))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'items' => 'Satu nota berisi paling banyak 100 barang.',
                'sale_date' => 'Tanggal penjualan paling lama 30 hari ke belakang.',
            ]);

        // Setiap baris valid dan stoknya cukup, tetapi totalnya melebihi kolom DECIMAL(15,2).
        $this->withToken($token)
            ->postJson('/api/v1/sales', $this->payload([
                $this->item($product, 10, '9999999999999.99'),
            ]))
            ->assertUnprocessable()
            ->assertExactJson(['message' => 'Total penjualan melebihi batas yang dapat disimpan.']);

        $this->assertDatabaseCount('sales', 0);
        $this->assertSame('10.00', $product->fresh()->current_stock);
    }

    /** Kondisi bisa berubah setelah request divalidasi, jadi service memeriksa ulang setelah mengunci. */
    public function test_service_rechecks_stock_and_availability_after_locking(): void
    {
        $rice = $this->productWithStock(5, ['name' => 'Beras Premium 5 kg', 'unit' => 'karung']);
        $tea = $this->productWithStock(10);
        $tea->update(['is_active' => false]);
        $this->actingAs($this->owner);

        try {
            app(SaleService::class)->create($this->business, ['sale_date' => '2026-12-18'], [
                ['product_id' => $rice->id, 'quantity' => '6', 'unit_price' => '75000'],
                ['product_id' => $tea->id, 'quantity' => '1', 'unit_price' => '5000'],
            ], (string) Str::uuid());

            $this->fail('Penjualan seharusnya ditolak.');
        } catch (ValidationException $exception) {
            $this->assertSame([
                'items.0.quantity' => ['Stok Beras Premium 5 kg tidak mencukupi. Sisa 5 karung.'],
                'items.1.product_id' => ['Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.'],
            ], $exception->errors());
        }

        $this->assertDatabaseCount('sales', 0);
        $this->assertSame('5.00', $rice->fresh()->current_stock);
    }

    public function test_sale_numbers_are_sequential_per_business_and_day_in_business_timezone(): void
    {
        $product = $this->productWithStock(10);
        $items = [$this->item($product, 1, 5000)];

        $first = $this->createSale($items);
        $second = $this->createSale($items);

        $this->assertSame('PJ-20261218-0001', Sale::find($first)->sale_number);
        $this->assertSame('PJ-20261218-0002', Sale::find($second)->sale_number);

        // Toko lain memulai nomor urutnya sendiri.
        $otherBusiness = Business::factory()->create();
        $otherProduct = $this->productWithStock(5, [], $otherBusiness);
        $this->forgetLogin();

        $this->withToken($this->tokenFor($otherBusiness->owner))
            ->postJson('/api/v1/sales', $this->payload([$this->item($otherProduct, 1, 5000)]))
            ->assertJsonPath('data.sale_number', 'PJ-20261218-0001');

        // 18 Des 17.30 UTC = 19 Des 00.30 WIB: sudah hari baru menurut zona waktu toko.
        $this->travelTo(Carbon::parse('2026-12-18 17:30:00', 'UTC'));
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->payload($items, ['sale_date' => '2026-12-19']))
            ->assertJsonPath('data.sale_number', 'PJ-20261219-0001');
    }

    public function test_cancel_requires_reason_and_is_rejected_for_archived_products(): void
    {
        $rice = $this->productWithStock(10);
        $coffee = $this->productWithStock(2, ['name' => 'Kopi Bubuk']);
        $id = $this->createSale([$this->item($rice, 1, 75000), $this->item($coffee, 2, 18000)]);
        $coffee->refresh()->delete(); // stok kopi habis terjual, lalu produknya diarsipkan
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson("/api/v1/sales/{$id}/cancel", ['reason' => '   '])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['reason' => 'Alasan pembatalan wajib diisi.']);

        $this->withToken($token)
            ->postJson("/api/v1/sales/{$id}/cancel", ['reason' => 'Salah input'])
            ->assertUnprocessable()
            ->assertExactJson([
                'message' => 'Produk berikut sudah diarsipkan: Kopi Bubuk. Pulihkan produk terlebih dahulu.',
            ]);

        $this->assertSame('completed', Sale::find($id)->status->value);
        $this->assertSame('9.00', $rice->fresh()->current_stock);
        $this->assertDatabaseMissing('stock_movements', ['type' => 'reversal']);
    }

    public function test_sales_of_another_business_cannot_be_accessed(): void
    {
        $otherBusiness = Business::factory()->create();
        $otherProduct = $this->productWithStock(5, [], $otherBusiness);
        $foreignId = $this->withToken($this->tokenFor($otherBusiness->owner))
            ->postJson('/api/v1/sales', $this->payload([$this->item($otherProduct, 2, 5000)]))
            ->assertCreated()
            ->json('data.id');

        $this->forgetLogin();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)->getJson('/api/v1/sales')->assertOk()->assertJsonCount(0, 'data');
        $this->withToken($token)->getJson("/api/v1/sales/{$foreignId}")->assertNotFound();
        $this->withToken($token)
            ->postJson("/api/v1/sales/{$foreignId}/cancel", ['reason' => 'Coba'])
            ->assertNotFound();

        $this->assertSame('completed', Sale::find($foreignId)->status->value);
        $this->assertSame('3.00', $otherProduct->fresh()->current_stock);
    }

    public function test_list_can_be_filtered_by_status_date_range_and_search(): void
    {
        $product = $this->productWithStock(20);
        $items = [$this->item($product, 1, 5000)];
        $first = $this->createSale($items, ['sale_date' => '2026-12-10', 'customer_name' => 'Bu Sari']);
        $second = $this->createSale($items, ['sale_date' => '2026-12-16']);
        $third = $this->createSale($items, ['sale_date' => '2026-12-12', 'customer_name' => 'Pak Budi']);
        $token = $this->tokenFor($this->owner);
        $this->withToken($token)
            ->postJson("/api/v1/sales/{$third}/cancel", ['reason' => 'Salah input'])
            ->assertOk();

        $this->withToken($token)
            ->getJson('/api/v1/sales')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('data.0.id', $second)
            ->assertJsonPath('data.1.id', $third)
            ->assertJsonPath('data.2.id', $first)
            ->assertJsonPath('data.0.items_count', 1)
            ->assertJsonPath('data.0.created_by.name', $this->owner->name)
            ->assertJsonMissingPath('data.0.estimated_profit');

        $this->withToken($token)
            ->getJson('/api/v1/sales?status=cancelled')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $third);
        $this->withToken($token)
            ->getJson('/api/v1/sales?date_from=2026-12-11&date_to=2026-12-16')
            ->assertJsonCount(2, 'data');
        $this->withToken($token)
            ->getJson('/api/v1/sales?date_from=2026-12-16')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $second);
        $this->withToken($token)
            ->getJson('/api/v1/sales?search=sari')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $first);
        $this->withToken($token)
            ->getJson('/api/v1/sales?search=0002')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $second);
        $this->withToken($token)
            ->getJson('/api/v1/sales?date_from=2026-12-16&date_to=2026-12-10')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date_to' => 'Tanggal akhir tidak boleh sebelum tanggal awal.']);
        $this->withToken($token)->getJson('/api/v1/sales?status=draft')->assertUnprocessable();
    }

    /** Pergerakan penjualan hanya dapat dibatalkan lewat pembatalan nota. */
    public function test_sale_movement_cannot_be_reversed_from_stock_history(): void
    {
        $product = $this->productWithStock(10);
        $id = $this->createSale([$this->item($product, 2, 5000)]);
        $movement = StockMovement::where('sale_id', $id)->sole();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/stock-movements/{$movement->id}/reverse", ['notes' => 'Coba batalkan'])
            ->assertUnprocessable()
            ->assertExactJson(['message' => 'Transaksi Penjualan tidak dapat dibatalkan dari riwayat stok.']);

        $this->assertSame('8.00', $product->fresh()->current_stock);
    }

    public function test_estimated_profit_uses_purchase_price_at_time_of_sale(): void
    {
        $product = $this->productWithStock(10, ['purchase_price' => 4000]);
        $id = $this->createSale([$this->item($product, 3, 5000)]);
        $product->update(['purchase_price' => 4500]);
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->createMember($this->business, BusinessRole::Admin)))
            ->getJson("/api/v1/sales/{$id}")
            ->assertOk()
            ->assertJsonPath('data.items.0.unit_cost', '4000.00')
            ->assertJsonPath('data.estimated_profit', '3000.00');
    }

    public function test_failed_sale_rolls_back_all_changes(): void
    {
        $rice = $this->productWithStock(20);
        $sugar = $this->productWithStock(10);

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
                ->postJson('/api/v1/sales', $this->payload([
                    $this->item($rice, 2, 75000),
                    $this->item($sugar, 1, 17000),
                ])),
            RuntimeException::class,
        );

        $this->assertDatabaseCount('sales', 0);
        $this->assertDatabaseCount('sale_items', 0);
        $this->assertSame('20.00', $rice->fresh()->current_stock);
        $this->assertSame('10.00', $sugar->fresh()->current_stock);
        $this->assertDatabaseMissing('stock_movements', ['type' => 'sale']);
    }

    /** Produk aktif milik $business (bawaan: bisnis uji); stok awal dicatat lewat StockService. */
    private function productWithStock(
        int|float|string $stock,
        array $attributes = [],
        ?Business $business = null,
    ): Product {
        $business ??= $this->business;
        $product = Product::factory()->for($business)->create($attributes);

        if ($stock > 0) {
            app(StockService::class)->record($product, MovementType::Initial, $stock, [
                'created_by' => $business->owner->id,
            ]);
        }

        return $product->refresh();
    }

    private function item(Product $product, int|float|string $quantity, int|float|string $unitPrice): array
    {
        return ['product_id' => $product->id, 'quantity' => $quantity, 'unit_price' => $unitPrice];
    }

    /** Data nota valid; $overrides menimpa atau menambah field. */
    private function payload(array $items, array $overrides = []): array
    {
        return [
            'sale_date' => '2026-12-18',
            'customer_name' => null,
            'notes' => null,
            'items' => $items,
            'idempotency_key' => (string) Str::uuid(),
            ...$overrides,
        ];
    }

    /** Menyimpan nota lewat API sebagai owner dan mengembalikan id-nya. */
    private function createSale(array $items, array $overrides = []): int
    {
        return $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->payload($items, $overrides))
            ->assertCreated()
            ->json('data.id');
    }
}
