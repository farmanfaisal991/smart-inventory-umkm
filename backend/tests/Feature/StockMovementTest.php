<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use App\Services\StockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

/**
 * API stok masuk, stok keluar, dan pembatalan: STK-01 s.d. STK-09, STK-11, STK-12,
 * serta aturan T-1 s.d. T-8 (alasan, tanggal, produk, idempotency, hak akses).
 *
 * STK-10 (dua transaksi bersamaan) dijaga oleh lockForUpdate di StockService;
 * test di sini berjalan berurutan sehingga tidak dapat mensimulasikannya.
 */
class StockMovementTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    /** STK-01 */
    public function test_stock_in_increases_stock_and_records_movement(): void
    {
        $product = $this->productWithStock(4, ['name' => 'Beras Premium 5 kg', 'unit' => 'karung']);

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/stock-movements', $this->payload($product, [
                'quantity' => 10,
                'reason' => 'supplier_bonus',
                'notes' => 'Bonus beli 10 karung',
            ]))
            ->assertCreated()
            ->assertJsonPath('message', 'Stok masuk berhasil dicatat.')
            ->assertJsonPath('data.type.value', 'in')
            ->assertJsonPath('data.reason.label', 'Bonus dari supplier')
            ->assertJsonPath('data.quantity_change', '10.00')
            ->assertJsonPath('data.stock_before', '4.00')
            ->assertJsonPath('data.stock_after', '14.00')
            ->assertJsonPath('data.product.name', 'Beras Premium 5 kg')
            ->assertJsonPath('data.created_by.id', $this->owner->id);

        $this->assertSame('14.00', $product->fresh()->current_stock);
        $this->assertDatabaseHas('stock_movements', [
            'id' => $response->json('data.id'),
            'business_id' => $this->business->id,
            'type' => 'in',
            'reason' => 'supplier_bonus',
            'notes' => 'Bonus beli 10 karung',
            'created_by' => $this->owner->id,
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'stock.in',
            'subject_id' => $response->json('data.id'),
            'description' => 'Mencatat stok masuk Beras Premium 5 kg sebanyak 10 karung',
        ]);
    }

    /** STK-02 */
    public function test_stock_out_decreases_stock_with_decimal_quantity(): void
    {
        $product = $this->productWithStock(12.5, ['unit' => 'kg']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/stock-movements', $this->payload($product, [
                'type' => 'out',
                'quantity' => '2.25',
                'reason' => 'damaged',
            ]))
            ->assertCreated()
            ->assertJsonPath('message', 'Stok keluar berhasil dicatat.')
            ->assertJsonPath('data.reason.label', 'Rusak / cacat')
            ->assertJsonPath('data.quantity_change', '-2.25')
            ->assertJsonPath('data.stock_before', '12.50')
            ->assertJsonPath('data.stock_after', '10.25');

        $this->assertSame('10.25', $product->fresh()->current_stock);
    }

    /** STK-03, T-2 */
    public function test_stock_out_exceeding_stock_is_rejected_without_changes(): void
    {
        $product = $this->productWithStock(4, ['name' => 'Minyak Goreng 2 L', 'unit' => 'pouch']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/stock-movements', $this->payload($product, [
                'type' => 'out',
                'quantity' => 5,
                'reason' => 'damaged',
            ]))
            ->assertUnprocessable()
            ->assertExactJson(['message' => 'Stok Minyak Goreng 2 L tidak mencukupi. Sisa 4 pouch.']);

        $this->assertSame('4.00', $product->fresh()->current_stock);
        $this->assertSame(1, $product->stockMovements()->count()); // hanya stok awal
        $this->assertSame(0, ActivityLog::where('action', 'stock.out')->count());
    }

    /** STK-04, T-3, T-6 */
    public function test_invalid_input_is_rejected_with_field_errors(): void
    {
        $product = $this->productWithStock(10);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['type', 'product_id', 'quantity', 'reason', 'idempotency_key']);

        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', $this->payload($product, [
                'type' => 'adjustment',
                'idempotency_key' => 'bukan-uuid',
            ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'type' => 'Pilihan jenis transaksi tidak valid.',
                'idempotency_key' => 'Kode transaksi harus berupa UUID yang valid.',
            ]);

        $invalidQuantities = [
            0 => 'Jumlah harus lebih besar dari 0.',
            -3 => 'Jumlah harus lebih besar dari 0.',
            '1.255' => 'Jumlah maksimal memiliki 2 angka di belakang koma.',
            'abc' => 'Jumlah harus berupa angka.',
        ];

        foreach ($invalidQuantities as $quantity => $message) {
            $this->withToken($token)
                ->postJson('/api/v1/stock-movements', $this->payload($product, ['quantity' => $quantity]))
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['quantity' => $message]);
        }

        $this->assertSame('10.00', $product->fresh()->current_stock);
        $this->assertSame(1, $product->stockMovements()->count());
    }

    /** STK-11, STK-12, T-1 */
    public function test_reason_must_match_type_and_other_requires_notes(): void
    {
        $product = $this->productWithStock(10);
        $token = $this->tokenFor($this->owner);

        $invalidReasons = [
            ['type' => 'out', 'reason' => 'sold'], // dihapus: penjualan lewat menu Penjualan
            ['type' => 'out', 'reason' => 'production'],
            ['type' => 'in', 'reason' => 'damaged'],
        ];

        foreach ($invalidReasons as $overrides) {
            $this->withToken($token)
                ->postJson('/api/v1/stock-movements', $this->payload($product, $overrides))
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['reason' => 'Pilihan alasan tidak valid.']);
        }

        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', $this->payload($product, [
                'type' => 'out',
                'reason' => 'other',
                'notes' => '   ',
            ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['notes' => 'Catatan wajib diisi jika alasan "Lainnya" dipilih.']);

        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', $this->payload($product, [
                'type' => 'out',
                'reason' => 'other',
                'notes' => 'Dipinjam toko sebelah',
            ]))
            ->assertCreated()
            ->assertJsonPath('data.reason.label', 'Lainnya')
            ->assertJsonPath('data.notes', 'Dipinjam toko sebelah');
    }

    /** T-5, MT */
    public function test_only_active_products_of_own_business_are_accepted(): void
    {
        $inactive = $this->productWithStock(10, ['is_active' => false]);
        $archived = Product::factory()->for($this->business)->create();
        $archived->delete();
        $foreign = Product::factory()->create();
        $token = $this->tokenFor($this->owner);

        foreach ([$inactive, $archived, $foreign] as $product) {
            $this->withToken($token)
                ->postJson('/api/v1/stock-movements', $this->payload($product))
                ->assertUnprocessable()
                ->assertJsonValidationErrors([
                    'product_id' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
                ]);
        }

        $this->assertSame('10.00', $inactive->fresh()->current_stock);
        $this->assertSame('0.00', $foreign->fresh()->current_stock);
    }

    /** T-4 */
    public function test_movement_date_defaults_to_business_today_and_is_limited(): void
    {
        // 18.00 UTC = 01.00 WIB tanggal 11 Desember.
        $this->travelTo(Carbon::parse('2026-12-10 18:00:00', 'UTC'));
        $product = $this->productWithStock(10);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', $this->payload($product))
            ->assertCreated()
            ->assertJsonPath('data.movement_date', '2026-12-11');

        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', $this->payload($product, ['movement_date' => '2026-11-11']))
            ->assertCreated()
            ->assertJsonPath('data.movement_date', '2026-11-11');

        $rejectedDates = [
            '2026-12-12' => 'Tanggal tidak boleh melewati hari ini.',
            '2026-11-10' => 'Tanggal paling lama 30 hari ke belakang.',
            '11-12-2026' => 'Tanggal harus berformat Y-m-d.',
        ];

        foreach ($rejectedDates as $date => $message) {
            $this->withToken($token)
                ->postJson('/api/v1/stock-movements', $this->payload($product, ['movement_date' => $date]))
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['movement_date' => $message]);
        }
    }

    /** STK-05, T-3 */
    public function test_same_idempotency_key_is_recorded_only_once(): void
    {
        $rice = $this->productWithStock(10);
        $sugar = $this->productWithStock(10);
        $token = $this->tokenFor($this->owner);
        $payload = $this->payload($rice, ['type' => 'out', 'quantity' => 3, 'reason' => 'expired']);

        $first = $this->withToken($token)
            ->postJson('/api/v1/stock-movements', $payload)
            ->assertCreated();

        // Kiriman ulang (mis. tombol ditekan dua kali atau koneksi putus lalu dicoba lagi).
        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', $payload)
            ->assertOk()
            ->assertJsonPath('message', 'Transaksi ini sudah tercatat sebelumnya. Stok tidak diubah lagi.')
            ->assertJsonPath('data.id', $first->json('data.id'))
            ->assertJsonPath('data.stock_after', '7.00');

        $this->assertSame('7.00', $rice->fresh()->current_stock);
        $this->assertSame(1, $rice->stockMovements()->where('type', 'out')->count());
        $this->assertSame(1, ActivityLog::where('action', 'stock.out')->count());

        // Kode yang sama untuk produk lain ditolak.
        $this->withToken($token)
            ->postJson('/api/v1/stock-movements', [...$payload, 'product_id' => $sugar->id])
            ->assertConflict()
            ->assertJsonPath('message', 'Kode transaksi sudah dipakai untuk transaksi lain. Muat ulang halaman, lalu coba lagi.');

        $this->assertSame('10.00', $sugar->fresh()->current_stock);
    }

    /** STK-06 */
    public function test_failed_save_rolls_back_stock_and_movement(): void
    {
        $product = $this->productWithStock(10);

        // Simulasi gangguan saat stok produk diperbarui, setelah baris riwayat tersimpan.
        Product::updating(fn () => throw new RuntimeException('Gagal memperbarui stok.'));
        $this->withoutExceptionHandling();

        $this->assertThrows(
            fn () => $this->withToken($this->tokenFor($this->owner))
                ->postJson('/api/v1/stock-movements', $this->payload($product, ['quantity' => 5])),
            RuntimeException::class,
        );

        $this->assertSame('10.00', $product->fresh()->current_stock);
        $this->assertSame(1, $product->stockMovements()->count());
    }

    /** STK-07 */
    public function test_reversing_stock_out_restores_stock_and_keeps_original(): void
    {
        $product = $this->productWithStock(10, ['name' => 'Gula Pasir 1 kg', 'unit' => 'kg']);
        $out = $this->recordMovement($product, MovementType::Out, -3);

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/stock-movements/{$out->id}/reverse", ['notes' => 'Salah input jumlah'])
            ->assertCreated()
            ->assertJsonPath('message', 'Transaksi berhasil dibatalkan.')
            ->assertJsonPath('data.type.value', 'reversal')
            ->assertJsonPath('data.reason', null)
            ->assertJsonPath('data.quantity_change', '3.00')
            ->assertJsonPath('data.stock_before', '7.00')
            ->assertJsonPath('data.stock_after', '10.00')
            ->assertJsonPath('data.reversed_movement_id', $out->id)
            ->assertJsonPath('data.notes', 'Salah input jumlah');

        $this->assertSame('10.00', $product->fresh()->current_stock);
        $this->assertSame('-3.00', $out->fresh()->quantity_change); // transaksi asli tetap ada dan tidak berubah
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'stock.reversed',
            'subject_id' => $response->json('data.id'),
            'description' => 'Membatalkan stok keluar Gula Pasir 1 kg sebanyak 3 kg',
        ]);
    }

    /** STK-08 */
    public function test_movement_can_only_be_reversed_once(): void
    {
        $product = $this->productWithStock(10);
        $out = $this->recordMovement($product, MovementType::Out, -3);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$out->id}/reverse", ['notes' => 'Salah input'])
            ->assertCreated();

        $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$out->id}/reverse", ['notes' => 'Salah input'])
            ->assertConflict()
            ->assertExactJson(['message' => 'Transaksi ini sudah dibatalkan sebelumnya.']);

        $this->assertSame('10.00', $product->fresh()->current_stock);
        $this->assertSame(1, StockMovement::where('reversed_movement_id', $out->id)->count());
    }

    /** T-7 */
    public function test_reversal_is_rejected_when_not_allowed(): void
    {
        $product = $this->productWithStock(5);
        $out = $this->recordMovement($product, MovementType::Out, -5);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$out->id}/reverse", ['notes' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['notes' => 'Alasan pembatalan wajib diisi.']);

        // Produk diarsipkan (stoknya sudah 0): pembatalan ditolak sampai produk dipulihkan.
        $product->delete();
        $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$out->id}/reverse", ['notes' => 'Salah input'])
            ->assertUnprocessable()
            ->assertJsonPath('message', "Produk {$product->name} sudah diarsipkan. Pulihkan produk terlebih dahulu.");

        $product->restore();
        $reversalId = $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$out->id}/reverse", ['notes' => 'Salah input'])
            ->assertCreated()
            ->json('data.id');

        // Baris pembatalan tidak dapat dibatalkan lagi.
        $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$reversalId}/reverse", ['notes' => 'Batal lagi'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Transaksi Pembalikan tidak dapat dibatalkan dari riwayat stok.');

        // Stok masuk yang barangnya sudah keluar tidak dapat dibatalkan karena stok akan minus.
        $tea = $this->productWithStock(0, ['name' => 'Teh Botol 350 ml', 'unit' => 'pcs']);
        $in = $this->recordMovement($tea, MovementType::In, 10);
        $this->recordMovement($tea, MovementType::Out, -8);

        $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$in->id}/reverse", ['notes' => 'Salah produk'])
            ->assertUnprocessable()
            ->assertExactJson([
                'message' => 'Transaksi tidak dapat dibatalkan karena stok Teh Botol 350 ml tinggal 2 pcs '
                    .'sehingga akan menjadi minus.',
            ]);

        $this->assertSame('5.00', $product->fresh()->current_stock);
        $this->assertSame('2.00', $tea->fresh()->current_stock);
    }

    /** STK-09 */
    public function test_current_stock_always_equals_sum_of_movements(): void
    {
        $rice = $this->productWithStock(20);
        $eggs = $this->productWithStock(12.5);
        $token = $this->tokenFor($this->owner);

        $requests = [
            $this->payload($rice, ['quantity' => 5]),
            $this->payload($rice, ['type' => 'out', 'quantity' => 7.5, 'reason' => 'own_use']),
            $this->payload($eggs, ['type' => 'out', 'quantity' => 0.25, 'reason' => 'damaged']),
        ];

        foreach ($requests as $payload) {
            $this->withToken($token)->postJson('/api/v1/stock-movements', $payload)->assertCreated();
        }

        $lastOut = StockMovement::where('type', 'out')->latest('id')->first();
        $this->withToken($token)
            ->postJson("/api/v1/stock-movements/{$lastOut->id}/reverse", ['notes' => 'Ternyata masih bagus'])
            ->assertCreated();

        $this->assertSame('17.50', $rice->fresh()->current_stock);
        $this->assertSame('12.50', $eggs->fresh()->current_stock);

        foreach ([$rice, $eggs] as $product) {
            $this->assertSame(
                $product->fresh()->current_stock,
                (string) $product->stockMovements()->sum('quantity_change'),
            );
        }
    }

    /** T-8, T-7 */
    public function test_staff_can_record_stock_but_only_owner_and_admin_can_reverse(): void
    {
        $product = $this->productWithStock(10);
        $staffToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($staffToken)
            ->getJson('/api/v1/stock-reasons')
            ->assertOk();

        $movementId = $this->withToken($staffToken)
            ->postJson('/api/v1/stock-movements', $this->payload($product, [
                'type' => 'out',
                'quantity' => 2,
                'reason' => 'own_use',
            ]))
            ->assertCreated()
            ->json('data.id');

        $this->withToken($staffToken)
            ->postJson("/api/v1/stock-movements/{$movementId}/reverse", ['notes' => 'Salah input'])
            ->assertForbidden();

        $this->assertSame('8.00', $product->fresh()->current_stock);

        $this->forgetLogin();
        $adminToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Admin));

        $this->withToken($adminToken)
            ->postJson("/api/v1/stock-movements/{$movementId}/reverse", ['notes' => 'Salah input'])
            ->assertCreated();

        $this->assertSame('10.00', $product->fresh()->current_stock);
    }

    /** MT */
    public function test_cannot_reverse_movement_of_another_business(): void
    {
        $otherBusiness = Business::factory()->create();
        $foreignProduct = Product::factory()->for($otherBusiness)->create();
        $foreignMovement = app(StockService::class)->record($foreignProduct, MovementType::In, 5, [
            'created_by' => $otherBusiness->owner_id,
        ]);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/stock-movements/{$foreignMovement->id}/reverse", ['notes' => 'Coba'])
            ->assertNotFound();

        $this->assertSame('5.00', $foreignProduct->fresh()->current_stock);
        $this->assertDatabaseCount('stock_movements', 1);
    }

    /** T-1 */
    public function test_reasons_endpoint_lists_options_for_stock_in_and_out(): void
    {
        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/stock-reasons')
            ->assertOk()
            ->assertJsonCount(7, 'data.in')
            ->assertJsonCount(9, 'data.out')
            ->assertJsonPath('data.in.0', ['value' => 'production', 'label' => 'Hasil produksi sendiri'])
            ->assertJsonPath('data.out.8', ['value' => 'other', 'label' => 'Lainnya'])
            ->assertJsonMissing(['value' => 'sold']);
    }

    /** Produk aktif milik bisnis uji; stok awal dicatat lewat StockService agar riwayatnya konsisten. */
    private function productWithStock(int|float $stock, array $attributes = []): Product
    {
        $product = Product::factory()->for($this->business)->create($attributes);

        if ($stock > 0) {
            $this->recordMovement($product, MovementType::Initial, $stock);
        }

        return $product->refresh();
    }

    /** Pergerakan stok langsung lewat StockService (tanpa API) atas nama owner. */
    private function recordMovement(Product $product, MovementType $type, int|float $change): StockMovement
    {
        return app(StockService::class)->record($product, $type, $change, ['created_by' => $this->owner->id]);
    }

    /** Data stok masuk valid; $overrides menimpa atau menambah field. */
    private function payload(Product $product, array $overrides = []): array
    {
        return [
            'type' => 'in',
            'product_id' => $product->id,
            'quantity' => 1,
            'reason' => 'production',
            'idempotency_key' => (string) Str::uuid(),
            ...$overrides,
        ];
    }
}
