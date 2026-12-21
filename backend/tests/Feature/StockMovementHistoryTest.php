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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** API riwayat stok (GET /stock-movements). */
class StockMovementHistoryTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        // 03.00 UTC = 10.00 WIB, 21 Desember 2026.
        $this->travelTo(Carbon::parse('2026-12-21 03:00:00', 'UTC'));
        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    public function test_history_lists_movements_newest_recorded_first_with_details(): void
    {
        $rice = $this->productWithStock(20, ['name' => 'Beras Premium 5 kg', 'unit' => 'karung']);
        $initial = $rice->stockMovements()->sole();
        $out = $this->record($rice, MovementType::Out, -2, ['reason' => 'damaged', 'notes' => 'Karung sobek']);
        // Dicatat terakhir, tapi tanggal kejadiannya paling awal.
        $in = $this->record($rice, MovementType::In, 5, ['reason' => 'production', 'movement_date' => '2026-12-10']);

        $this->history($this->owner)
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('data.0.id', $in->id)
            ->assertJsonPath('data.1.id', $out->id)
            ->assertJsonPath('data.2.id', $initial->id)
            ->assertJsonPath('data.0.movement_date', '2026-12-10')
            ->assertJsonPath('data.0.stock_before', '18.00')
            ->assertJsonPath('data.1.stock_after', '18.00')
            ->assertJsonPath('data.1.type.label', 'Stok keluar')
            ->assertJsonPath('data.1.reason.label', 'Rusak / cacat')
            ->assertJsonPath('data.1.quantity_change', '-2.00')
            ->assertJsonPath('data.1.notes', 'Karung sobek')
            ->assertJsonPath('data.1.product', [
                'id' => $rice->id,
                'sku' => $rice->sku,
                'name' => 'Beras Premium 5 kg',
                'unit' => 'karung',
                'current_stock' => '23.00',
                'is_archived' => false,
            ])
            ->assertJsonPath('data.1.created_by.name', $this->owner->name)
            ->assertJsonPath('data.1.source', null)
            ->assertJsonPath('data.1.reversal', null)
            ->assertJsonPath('data.1.reversed_movement', null);
    }

    public function test_movements_of_other_businesses_are_never_listed(): void
    {
        $product = $this->productWithStock(5);
        $otherBusiness = Business::factory()->create();
        $otherProduct = $this->productWithStock(7, [], $otherBusiness);

        $this->history($this->owner)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.product.id', $product->id);

        $this->history($this->owner, ['product_id' => $otherProduct->id])
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->history($otherBusiness->owner)
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.product.id', $otherProduct->id);
    }

    public function test_staff_only_sees_movements_they_recorded(): void
    {
        $product = $this->productWithStock(10);
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $admin = $this->createMember($this->business, BusinessRole::Admin);
        $staffOut = $this->record($product, MovementType::Out, -1, [
            'reason' => 'own_use',
            'created_by' => $staff->id,
        ]);

        $this->history($staff)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $staffOut->id);

        // user_id orang lain tidak berpengaruh untuk staff.
        $this->history($staff, ['user_id' => $this->owner->id])
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $staffOut->id);

        $this->history($admin)->assertJsonPath('meta.total', 2);
    }

    public function test_owner_can_filter_by_recorder(): void
    {
        $product = $this->productWithStock(10);
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $staffOut = $this->record($product, MovementType::Out, -1, [
            'reason' => 'own_use',
            'created_by' => $staff->id,
        ]);

        $this->history($this->owner, ['user_id' => $staff->id])
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $staffOut->id)
            ->assertJsonPath('data.0.created_by.name', $staff->name);
    }

    public function test_filters_by_type_product_and_movement_date(): void
    {
        $rice = $this->productWithStock(20);
        $sugar = $this->productWithStock(10);
        $old = $this->record($rice, MovementType::Out, -2, ['reason' => 'damaged', 'movement_date' => '2026-12-05']);
        $recent = $this->record($sugar, MovementType::Out, -1, ['reason' => 'expired', 'movement_date' => '2026-12-15']);

        $this->history($this->owner, ['type' => 'out'])
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.id', $recent->id)
            ->assertJsonPath('data.1.id', $old->id);

        // Stok awal + stok keluar gula.
        $this->history($this->owner, ['product_id' => $sugar->id])->assertJsonPath('meta.total', 2);

        $this->history($this->owner, ['date_from' => '2026-12-01', 'date_to' => '2026-12-10'])
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $old->id);

        $this->history($this->owner, ['date_from' => '2026-12-15', 'type' => 'out'])
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $recent->id);
    }

    public function test_search_matches_product_name_or_sku_including_archived_products(): void
    {
        $rice = $this->productWithStock(5, ['name' => 'Beras Premium 5 kg', 'sku' => 'BRS-5']);
        $sugar = $this->productWithStock(3, ['name' => 'Gula Pasir 1 kg', 'sku' => 'GLP-1']);
        $sugar->delete();

        $this->history($this->owner, ['search' => 'beras'])
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.product.id', $rice->id);

        $this->history($this->owner, ['search' => 'glp'])
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.product.id', $sugar->id)
            ->assertJsonPath('data.0.product.is_archived', true);

        // % dicari sebagai teks biasa, bukan wildcard.
        $this->history($this->owner, ['search' => '%'])->assertJsonPath('meta.total', 0);
    }

    public function test_invalid_filters_are_rejected(): void
    {
        $this->history($this->owner, ['date_from' => '2026-12-18', 'date_to' => '2026-12-01'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date_to' => 'Tanggal akhir tidak boleh sebelum tanggal awal.']);

        $this->history($this->owner, [
            'type' => 'transfer',
            'date_from' => '2026-13-01',
            'per_page' => 101,
            'product_id' => 'abc',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['type', 'date_from', 'per_page', 'product_id']);
    }

    public function test_rows_link_purchases_and_sales_as_source_documents(): void
    {
        $product = $this->productWithStock(10, ['selling_price' => 5000]);
        $token = $this->tokenFor($this->owner);

        $purchase = $this->withToken($token)
            ->postJson('/api/v1/purchase-orders', [
                'supplier_id' => null,
                'purchase_date' => '2026-12-20',
                'items' => [['product_id' => $product->id, 'quantity' => 4, 'unit_price' => 3000]],
                'complete' => true,
                'idempotency_key' => (string) Str::uuid(),
            ])
            ->assertCreated()
            ->json('data');

        $sale = $this->withToken($token)
            ->postJson('/api/v1/sales', [
                'sale_date' => '2026-12-21',
                'items' => [['product_id' => $product->id, 'quantity' => 3, 'unit_price' => 5000]],
                'idempotency_key' => (string) Str::uuid(),
            ])
            ->assertCreated()
            ->json('data');

        $this->withToken($token)
            ->postJson("/api/v1/sales/{$sale['id']}/cancel", ['reason' => 'Pembeli batal'])
            ->assertOk();

        $this->history($this->owner)
            ->assertJsonPath('meta.total', 4)
            ->assertJsonPath('data.0.type.value', 'reversal')
            ->assertJsonPath('data.0.source', [
                'type' => 'sale',
                'id' => $sale['id'],
                'number' => $sale['sale_number'],
            ])
            ->assertJsonPath('data.0.reversed_movement.type.value', 'sale')
            ->assertJsonPath('data.1.type.value', 'sale')
            ->assertJsonPath('data.1.source.number', $sale['sale_number'])
            ->assertJsonPath('data.2.type.value', 'purchase')
            ->assertJsonPath('data.2.source', [
                'type' => 'purchase',
                'id' => $purchase['id'],
                'number' => $purchase['po_number'],
            ])
            ->assertJsonPath('data.3.type.value', 'initial')
            ->assertJsonPath('data.3.source', null);
    }

    public function test_reversed_movement_shows_reason_and_who_cancelled_it(): void
    {
        $product = $this->productWithStock(10);
        $out = $this->record($product, MovementType::Out, -3, ['reason' => 'damaged']);
        $admin = $this->createMember($this->business, BusinessRole::Admin);

        $reversalId = $this->withToken($this->tokenFor($admin))
            ->postJson("/api/v1/stock-movements/{$out->id}/reverse", ['notes' => 'Salah catat jumlah'])
            ->assertCreated()
            ->json('data.id');

        $this->history($this->owner)
            ->assertJsonPath('data.0.id', $reversalId)
            ->assertJsonPath('data.0.type.label', 'Pembalikan')
            ->assertJsonPath('data.0.quantity_change', '3.00')
            ->assertJsonPath('data.0.reversed_movement', [
                'id' => $out->id,
                'type' => ['value' => 'out', 'label' => 'Stok keluar'],
                'movement_date' => '2026-12-21',
            ])
            ->assertJsonPath('data.0.can_reverse', false)
            ->assertJsonPath('data.1.id', $out->id)
            ->assertJsonPath('data.1.reversal', [
                'id' => $reversalId,
                'notes' => 'Salah catat jumlah',
                'created_by' => ['id' => $admin->id, 'name' => $admin->name],
                'created_at' => '2026-12-21T03:00:00+00:00',
            ])
            ->assertJsonPath('data.1.can_reverse', false);
    }

    public function test_can_reverse_follows_type_reversal_status_archive_and_permission(): void
    {
        $product = $this->productWithStock(10);
        $initial = $product->stockMovements()->sole();
        $in = $this->record($product, MovementType::In, 2, ['reason' => 'production']);
        $out = $this->record($product, MovementType::Out, -1, ['reason' => 'damaged']);
        $sale = $this->record($product, MovementType::Sale, -1);
        $purchase = $this->record($product, MovementType::Purchase, 3);
        $reversed = $this->record($product, MovementType::In, 1, ['reason' => 'production']);
        $reversal = app(StockService::class)->reverse($reversed, [
            'notes' => 'Salah catat',
            'created_by' => $this->owner->id,
        ]);
        $archived = $this->productWithStock(4);
        $archivedInitial = $archived->stockMovements()->sole();
        $archived->delete();

        $ownerFlags = $this->reverseFlags($this->owner);
        $this->assertTrue($ownerFlags[$initial->id]);
        $this->assertTrue($ownerFlags[$in->id]);
        $this->assertTrue($ownerFlags[$out->id]);
        $this->assertFalse($ownerFlags[$sale->id]);
        $this->assertFalse($ownerFlags[$purchase->id]);
        $this->assertFalse($ownerFlags[$reversed->id]);
        $this->assertFalse($ownerFlags[$reversal->id]);
        $this->assertFalse($ownerFlags[$archivedInitial->id]);

        $admin = $this->createMember($this->business, BusinessRole::Admin);
        $this->assertTrue($this->reverseFlags($admin)[$in->id]);

        // Staff tidak boleh membatalkan, termasuk transaksinya sendiri.
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $staffIn = $this->record($product, MovementType::In, 1, [
            'reason' => 'production',
            'created_by' => $staff->id,
        ]);
        $this->assertFalse($this->reverseFlags($staff)[$staffIn->id]);
    }

    public function test_history_is_paginated_15_rows_by_default(): void
    {
        $product = $this->productWithStock(100);

        foreach (range(1, 15) as $ignored) {
            $this->record($product, MovementType::Out, -1, ['reason' => 'own_use']);
        }

        $this->history($this->owner)
            ->assertJsonPath('meta.total', 16)
            ->assertJsonPath('meta.per_page', 15)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonCount(15, 'data');

        $this->history($this->owner, ['per_page' => 5, 'page' => 2])
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonCount(5, 'data');
    }

    public function test_query_count_does_not_grow_with_number_of_rows(): void
    {
        $product = $this->productWithStock(50);
        $this->reversedOut($product);
        $queriesForFewRows = $this->historyQueryCount();

        foreach (range(1, 5) as $ignored) {
            $this->reversedOut($product);
            $this->record($product, MovementType::In, 1, ['reason' => 'production']);
        }

        $this->assertSame($queriesForFewRows, $this->historyQueryCount());
    }

    public function test_guest_cannot_view_history(): void
    {
        $this->getJson('/api/v1/stock-movements')->assertUnauthorized();
    }

    /** Request riwayat sebagai $user (login sebelumnya di-reset dulu). */
    private function history(User $user, array $query = []): TestResponse
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user))
            ->getJson('/api/v1/stock-movements?'.http_build_query($query));
    }

    /** [id pergerakan => can_reverse] menurut $user. */
    private function reverseFlags(User $user): array
    {
        return collect($this->history($user, ['per_page' => 100])->assertOk()->json('data'))
            ->mapWithKeys(fn (array $row) => [$row['id'] => $row['can_reverse']])
            ->all();
    }

    /** Jumlah query untuk satu request riwayat. */
    private function historyQueryCount(): int
    {
        $this->forgetLogin();
        $token = $this->tokenFor($this->owner);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->withToken($token)->getJson('/api/v1/stock-movements?per_page=100')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return $count;
    }

    /** Stok keluar 1 lalu langsung dibatalkan. */
    private function reversedOut(Product $product): void
    {
        $out = $this->record($product, MovementType::Out, -1, ['reason' => 'damaged']);

        app(StockService::class)->reverse($out, [
            'notes' => 'Salah catat',
            'created_by' => $this->owner->id,
        ]);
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

    /** Catat pergerakan lewat StockService; pencatat default owner. */
    private function record(Product $product, MovementType $type, int|float $change, array $attributes = []): StockMovement
    {
        return app(StockService::class)->record($product, $type, $change, [
            'created_by' => $this->owner->id,
            ...$attributes,
        ]);
    }
}
