<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\Business;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use App\Services\StockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** API stock opname (/stock-opnames). */
class StockOpnameTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        // 03.00 UTC = 10.00 WIB, 29 Desember 2026.
        $this->travelTo(Carbon::parse('2026-12-29 03:00:00', 'UTC'));
        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    public function test_draft_saves_counts_without_changing_stock(): void
    {
        $rice = $this->productWithStock(10);
        $sugar = $this->productWithStock(5);

        $this->saveOpname([
            $this->item($rice, 10, 8, 'Karung sobek'),
            $this->item($sugar, 5, 5),
        ], ['notes' => 'Hitung akhir bulan'])
            ->assertCreated()
            ->assertJsonPath('data.opname_number', 'OPN-202612-0001')
            ->assertJsonPath('data.opname_date', '2026-12-29')
            ->assertJsonPath('data.status.value', 'draft')
            ->assertJsonPath('data.notes', 'Hitung akhir bulan')
            ->assertJsonPath('data.items_count', 2)
            ->assertJsonPath('data.difference_count', 1)
            ->assertJsonPath('data.items.0.difference', '-2.00')
            ->assertJsonPath('data.items.0.reason', 'Karung sobek')
            ->assertJsonPath('data.items.1.difference', '0.00')
            ->assertJsonPath('data.items.1.reason', null);

        $this->assertSame('10.00', $rice->refresh()->current_stock);
        $this->assertSame(0, StockMovement::where('type', MovementType::Adjustment)->count());
    }

    public function test_completing_adjusts_stock_and_records_movements_only_for_differences(): void
    {
        $rice = $this->productWithStock(10);
        $sugar = $this->productWithStock(5);
        $oil = $this->productWithStock(3);

        $id = $this->saveOpname([
            $this->item($rice, 10, 8, 'Karung sobek'),
            $this->item($sugar, 5, 7.5, 'Salah hitung saat stok masuk'),
            $this->item($oil, 3, 3),
        ], ['complete' => true])
            ->assertCreated()
            ->assertJsonPath('data.status.value', 'completed')
            ->assertJsonPath('data.completed_by.id', $this->owner->id)
            ->json('data.id');

        $this->assertSame('8.00', $rice->refresh()->current_stock);
        $this->assertSame('7.50', $sugar->refresh()->current_stock);
        $this->assertSame('3.00', $oil->refresh()->current_stock);

        $adjustments = StockMovement::where('type', MovementType::Adjustment)->orderBy('product_id')->get();
        $this->assertCount(2, $adjustments);
        $this->assertSame('-2.00', $adjustments[0]->quantity_change);
        $this->assertSame('Karung sobek', $adjustments[0]->notes);
        $this->assertSame('2.50', $adjustments[1]->quantity_change);
        $this->assertSame($id, $adjustments[0]->stock_opname_id);
        $this->assertSame('2026-12-29', $adjustments[0]->movement_date->toDateString());
    }

    public function test_draft_can_be_completed_later(): void
    {
        $rice = $this->productWithStock(10);
        $id = $this->saveOpname([$this->item($rice, 10, 12, 'Ada stok di gudang belakang')])->json('data.id');

        $this->request('POST', "/api/v1/stock-opnames/{$id}/complete")
            ->assertOk()
            ->assertJsonPath('message', 'Stok berhasil disesuaikan dengan hasil hitung fisik.')
            ->assertJsonPath('data.status.value', 'completed');

        $this->assertSame('12.00', $rice->refresh()->current_stock);
    }

    public function test_reason_is_required_for_differences_when_adjusting(): void
    {
        $rice = $this->productWithStock(10, ['name' => 'Beras Premium 5 kg']);

        $this->saveOpname([$this->item($rice, 10, 8)], ['complete' => true])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items.0.reason']);

        $id = $this->saveOpname([$this->item($rice, 10, 8)])->assertCreated()->json('data.id');

        $this->request('POST', "/api/v1/stock-opnames/{$id}/complete")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Alasan wajib diisi untuk produk yang stok fisiknya berbeda: Beras Premium 5 kg.');

        $this->assertSame('10.00', $rice->refresh()->current_stock);
    }

    public function test_stock_that_changed_since_counting_is_rejected(): void
    {
        $rice = $this->productWithStock(10, ['name' => 'Beras Premium 5 kg', 'unit' => 'karung']);
        $id = $this->saveOpname([$this->item($rice, 10, 8, 'Karung sobek')])->json('data.id');

        // Ada penjualan setelah barang dihitung.
        app(StockService::class)->record($rice, MovementType::Out, -1, [
            'reason' => 'damaged',
            'created_by' => $this->owner->id,
        ]);

        $this->request('POST', "/api/v1/stock-opnames/{$id}/complete")
            ->assertConflict()
            ->assertJsonPath(
                'message',
                'Stok berubah sejak dihitung: Beras Premium 5 kg (sistem kini 9 karung). '
                    .'Muat ulang opname, periksa kembali stok fisiknya, lalu simpan ulang.',
            );

        $this->assertSame('9.00', $rice->refresh()->current_stock);
        $this->assertSame(0, StockMovement::where('type', MovementType::Adjustment)->count());
    }

    public function test_completed_opname_cannot_be_completed_changed_or_deleted(): void
    {
        $rice = $this->productWithStock(10);
        $id = $this->saveOpname([$this->item($rice, 10, 8, 'Rusak')], ['complete' => true])->json('data.id');

        $this->request('POST', "/api/v1/stock-opnames/{$id}/complete")->assertConflict();
        $this->request('PUT', "/api/v1/stock-opnames/{$id}", ['items' => [$this->item($rice, 8, 8)]])->assertConflict();
        $this->request('DELETE', "/api/v1/stock-opnames/{$id}")->assertConflict();

        $this->assertSame('8.00', $rice->refresh()->current_stock);
        $this->assertSame(1, StockMovement::where('type', MovementType::Adjustment)->count());
    }

    public function test_draft_can_be_replaced_and_deleted(): void
    {
        $rice = $this->productWithStock(10);
        $sugar = $this->productWithStock(5);
        $id = $this->saveOpname([$this->item($rice, 10, 9), $this->item($sugar, 5, 4)])->json('data.id');

        $this->request('PUT', "/api/v1/stock-opnames/{$id}", [
            'notes' => 'Hanya beras',
            'items' => [$this->item($rice, 10, 10)],
        ])
            ->assertOk()
            ->assertJsonPath('data.items_count', 1)
            ->assertJsonPath('data.difference_count', 0)
            ->assertJsonPath('data.notes', 'Hanya beras');

        $this->request('DELETE', "/api/v1/stock-opnames/{$id}")
            ->assertOk()
            ->assertJsonPath('message', 'Draft opname berhasil dihapus.');

        $this->request('GET', "/api/v1/stock-opnames/{$id}")->assertNotFound();
    }

    public function test_archived_product_blocks_adjustment(): void
    {
        $rice = $this->productWithStock(10, ['name' => 'Beras Premium 5 kg']);
        $id = $this->saveOpname([$this->item($rice, 10, 8, 'Rusak')])->json('data.id');
        $rice->delete();

        $this->request('POST', "/api/v1/stock-opnames/{$id}/complete")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Produk berikut sudah diarsipkan: Beras Premium 5 kg. Hapus dari opname atau pulihkan produknya.');
    }

    public function test_staff_is_forbidden_and_other_businesses_get_404(): void
    {
        $rice = $this->productWithStock(10);
        $id = $this->saveOpname([$this->item($rice, 10, 10)])->json('data.id');
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $other = Business::factory()->create();

        $this->request('GET', '/api/v1/stock-opnames', [], $staff)->assertForbidden();
        $this->request('POST', '/api/v1/stock-opnames', ['items' => [$this->item($rice, 10, 9)]], $staff)->assertForbidden();
        $this->request('GET', "/api/v1/stock-opnames/{$id}", [], $other->owner)->assertNotFound();
        $this->request('GET', '/api/v1/stock-opnames', [], $other->owner)->assertOk()->assertJsonPath('meta.total', 0);
        $this->request('GET', '/api/v1/stock-opnames')->assertOk()->assertJsonPath('meta.total', 1);
    }

    public function test_history_shows_the_opname_as_source(): void
    {
        $rice = $this->productWithStock(10);
        $this->saveOpname([$this->item($rice, 10, 8, 'Rusak')], ['complete' => true]);

        $this->request('GET', '/api/v1/stock-movements')
            ->assertOk()
            ->assertJsonPath('data.0.type.label', 'Penyesuaian')
            ->assertJsonPath('data.0.notes', 'Rusak')
            ->assertJsonPath('data.0.source.type', 'opname')
            ->assertJsonPath('data.0.source.number', 'OPN-202612-0001')
            ->assertJsonPath('data.0.can_reverse', false);
    }

    public function test_list_filters_and_numbers_increase(): void
    {
        $rice = $this->productWithStock(10);
        $this->saveOpname([$this->item($rice, 10, 10)]);
        $this->saveOpname([$this->item($rice, 10, 9, 'Hilang')], ['complete' => true]);

        $this->request('GET', '/api/v1/stock-opnames')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.opname_number', 'OPN-202612-0002')
            ->assertJsonPath('data.0.difference_count', 1)
            ->assertJsonPath('data.1.opname_number', 'OPN-202612-0001');

        $this->request('GET', '/api/v1/stock-opnames?status=draft')
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.opname_number', 'OPN-202612-0001');

        $this->request('GET', '/api/v1/stock-opnames?search=0002')->assertJsonPath('meta.total', 1);
    }

    public function test_invalid_counts_are_rejected(): void
    {
        $rice = $this->productWithStock(10);
        $foreign = $this->productWithStock(3, [], Business::factory()->create());

        $this->saveOpname([$this->item($rice, 10, -1)])->assertJsonValidationErrors(['items.0.physical_stock']);
        $this->saveOpname([$this->item($rice, 10, 1.555)])->assertJsonValidationErrors(['items.0.physical_stock']);
        $this->saveOpname([$this->item($rice, 10, 9), $this->item($rice, 10, 8)])->assertJsonValidationErrors(['items.1.product_id']);
        $this->saveOpname([$this->item($foreign, 3, 3)])->assertJsonValidationErrors(['items.0.product_id']);
        $this->saveOpname([])->assertJsonValidationErrors(['items']);
    }

    private function request(string $method, string $uri, array $data = [], ?User $user = null): TestResponse
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))->json($method, $uri, $data);
    }

    private function saveOpname(array $items, array $overrides = []): TestResponse
    {
        return $this->request('POST', '/api/v1/stock-opnames', ['items' => $items, ...$overrides]);
    }

    private function item(Product $product, int|float $system, int|float $physical, ?string $reason = null): array
    {
        return [
            'product_id' => $product->id,
            'system_stock' => $system,
            'physical_stock' => $physical,
            'reason' => $reason,
        ];
    }

    /** Produk baru beserta stok awalnya; default milik bisnis uji. */
    private function productWithStock(int|float $stock, array $attributes = [], ?Business $business = null): Product
    {
        $business ??= $this->business;
        $product = Product::factory()->for($business)->create($attributes);

        if ($stock > 0) {
            app(StockService::class)->record($product, MovementType::Initial, $stock, [
                'created_by' => $business->owner->id,
            ]);
        }

        return $product->refresh();
    }
}
