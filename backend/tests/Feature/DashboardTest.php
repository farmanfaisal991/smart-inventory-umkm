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
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** API Beranda (GET /dashboard). */
class DashboardTest extends TestCase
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

    public function test_stock_summary_counts_active_products_only(): void
    {
        $this->productWithStock(20, ['unit' => 'kg', 'purchase_price' => 10000, 'minimum_stock' => 5]);
        $this->productWithStock(3, ['unit' => 'kg', 'purchase_price' => 2500, 'minimum_stock' => 5]);
        $this->productWithStock(0, ['unit' => 'dus', 'purchase_price' => 1000, 'minimum_stock' => 5]);
        $this->productWithStock(12.5, ['unit' => 'pcs', 'purchase_price' => 4000.5, 'minimum_stock' => 2]);

        // Tidak dihitung: produk nonaktif dan produk yang diarsipkan.
        $this->productWithStock(50, ['unit' => 'kg', 'purchase_price' => 1000])
            ->forceFill(['is_active' => false])
            ->save();
        $this->productWithStock(7, ['unit' => 'liter', 'purchase_price' => 1000])->delete();

        $this->dashboard($this->owner)
            ->assertOk()
            ->assertJsonPath('data.today', '2026-12-21')
            ->assertJsonPath('data.stock.product_count', 4)
            ->assertJsonPath('data.stock.total_quantity', '35.50')
            // dus tidak muncul karena stoknya 0.
            ->assertJsonPath('data.stock.quantity_by_unit', [
                ['unit' => 'kg', 'quantity' => '23.00'],
                ['unit' => 'pcs', 'quantity' => '12.50'],
            ])
            ->assertJsonPath('data.stock.low_stock_count', 1)
            ->assertJsonPath('data.stock.out_of_stock_count', 1)
            // 20 x 10.000 + 3 x 2.500 + 12,5 x 4.000,50
            ->assertJsonPath('data.stock.inventory_value', '257506.25');
    }

    public function test_restock_list_shows_out_of_stock_first_then_lowest_remaining_ratio(): void
    {
        $nearlyGone = $this->productWithStock(1, ['minimum_stock' => 10]);
        $low = $this->productWithStock(4, ['minimum_stock' => 5]);
        $empty = $this->productWithStock(0, ['minimum_stock' => 5]);
        $this->productWithStock(30, ['minimum_stock' => 5]);
        $this->productWithStock(1, ['minimum_stock' => 5])
            ->forceFill(['is_active' => false])
            ->save();

        $this->dashboard($this->owner)
            ->assertOk()
            ->assertJsonCount(3, 'data.restock_products')
            ->assertJsonPath('data.restock_products.0.id', $empty->id)
            ->assertJsonPath('data.restock_products.0.stock_status', ['value' => 'out', 'label' => 'Habis'])
            ->assertJsonPath('data.restock_products.1.id', $nearlyGone->id)
            ->assertJsonPath('data.restock_products.1.stock_status.label', 'Hampir habis')
            ->assertJsonPath('data.restock_products.2.id', $low->id)
            ->assertJsonPath('data.restock_products.2.current_stock', '4.00')
            ->assertJsonPath('data.restock_products.2.minimum_stock', '5.00');
    }

    public function test_restock_list_is_limited_to_five_products(): void
    {
        foreach (range(1, 6) as $stock) {
            $this->productWithStock($stock, ['minimum_stock' => 10]);
        }

        $this->dashboard($this->owner)
            ->assertJsonCount(5, 'data.restock_products')
            ->assertJsonPath('data.restock_products.4.current_stock', '5.00')
            ->assertJsonPath('data.stock.low_stock_count', 6);
    }

    public function test_movement_totals_cover_stock_in_purchases_stock_out_and_sales_of_the_last_30_days(): void
    {
        // Stok awal tidak dihitung sebagai barang masuk.
        $product = $this->productWithStock(100);
        $this->record($product, MovementType::In, 2, ['reason' => 'production', 'movement_date' => '2026-11-22']);
        $this->record($product, MovementType::In, 5, ['reason' => 'production', 'movement_date' => '2026-11-21']);
        $this->record($product, MovementType::Out, -4, ['reason' => 'damaged', 'movement_date' => '2026-12-20']);
        $this->record($product, MovementType::In, 10, ['reason' => 'supplier_bonus']);
        $this->createPurchase([$this->item($product, 6, 5000)], ['purchase_date' => '2026-12-15', 'complete' => true]);
        $this->createSale([$this->item($product, 3, 7500)]);

        // Transaksi yang dibatalkan dan baris pembaliknya sama-sama tidak dihitung.
        $cancelledOut = $this->record($product, MovementType::Out, -1, ['reason' => 'lost', 'movement_date' => '2026-12-19']);
        app(StockService::class)->reverse($cancelledOut, ['notes' => 'Salah catat', 'created_by' => $this->owner->id]);
        $this->cancelSale($this->createSale([$this->item($product, 2, 7500)], ['sale_date' => '2026-12-18']));

        $response = $this->dashboard($this->owner)
            ->assertOk()
            ->assertJsonPath('data.movements.date_from', '2026-11-22')
            ->assertJsonPath('data.movements.date_to', '2026-12-21')
            ->assertJsonPath('data.movements.in', ['quantity' => '18.00', 'count' => 3])
            ->assertJsonPath('data.movements.out', ['quantity' => '7.00', 'count' => 2])
            ->assertJsonCount(30, 'data.movements.daily')
            ->assertJsonPath('data.movements.daily.0', ['date' => '2026-11-22', 'in' => '2.00', 'out' => '0.00'])
            ->assertJsonPath('data.movements.daily.29', ['date' => '2026-12-21', 'in' => '10.00', 'out' => '3.00']);

        $daily = collect($response->json('data.movements.daily'))->keyBy('date');
        $this->assertSame(['date' => '2026-12-20', 'in' => '0.00', 'out' => '4.00'], $daily['2026-12-20']);
        $this->assertSame(['date' => '2026-12-15', 'in' => '6.00', 'out' => '0.00'], $daily['2026-12-15']);
        $this->assertSame(['date' => '2026-12-19', 'in' => '0.00', 'out' => '0.00'], $daily['2026-12-19']);
        $this->assertSame(['date' => '2026-12-18', 'in' => '0.00', 'out' => '0.00'], $daily['2026-12-18']);
    }

    public function test_today_follows_the_business_time_zone(): void
    {
        // 17.30 UTC = 00.30 WIB, 22 Desember 2026.
        $this->travelTo(Carbon::parse('2026-12-21 17:30:00', 'UTC'));
        $product = $this->productWithStock(10);
        $this->createSale([$this->item($product, 1, 5000)], ['sale_date' => '2026-12-22']);
        $this->createSale([$this->item($product, 2, 5000)], ['sale_date' => '2026-12-21']);

        $this->dashboard($this->owner)
            ->assertOk()
            ->assertJsonPath('data.today', '2026-12-22')
            ->assertJsonPath('data.sales_today', ['count' => 1, 'total_amount' => '5000.00'])
            ->assertJsonPath('data.movements.date_to', '2026-12-22')
            ->assertJsonPath('data.purchases.month_start', '2026-12-01');
    }

    public function test_sales_today_counts_completed_sales_and_staff_only_sees_their_own(): void
    {
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $product = $this->productWithStock(20);
        $this->createSale([$this->item($product, 2, 7500)]);
        $this->createSale([$this->item($product, 1, 7500)], [], $staff);
        $this->cancelSale($this->createSale([$this->item($product, 4, 7500)]));
        $this->createSale([$this->item($product, 1, 9000)], ['sale_date' => '2026-12-20']);

        $this->dashboard($this->owner)
            ->assertJsonPath('data.sales_today', ['count' => 2, 'total_amount' => '22500.00']);

        $this->dashboard($staff)
            ->assertJsonPath('data.sales_today', ['count' => 1, 'total_amount' => '7500.00']);
    }

    public function test_purchase_summary_counts_completed_this_month_and_all_open_drafts(): void
    {
        $product = $this->productWithStock(10);
        $this->createPurchase([$this->item($product, 4, 15000)], ['complete' => true]);
        $this->createPurchase([$this->item($product, 1, 15000)], ['purchase_date' => '2026-12-01', 'complete' => true]);
        $this->createPurchase([$this->item($product, 2, 9000)], ['purchase_date' => '2026-11-30', 'complete' => true]);
        $this->createPurchase([$this->item($product, 1, 1000)]);
        $this->createPurchase([$this->item($product, 1, 1000)], ['purchase_date' => '2026-11-28']);
        $this->cancelPurchase($this->createPurchase([$this->item($product, 3, 1000)], ['complete' => true]));

        $this->dashboard($this->owner)
            ->assertOk()
            ->assertJsonPath('data.purchases', [
                'month_start' => '2026-12-01',
                'completed_count' => 2,
                'completed_amount' => '75000.00',
                'draft_count' => 2,
            ]);
    }

    public function test_sections_follow_role_permissions(): void
    {
        $this->productWithStock(5);
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $admin = $this->createMember($this->business, BusinessRole::Admin);

        $this->dashboard($staff)
            ->assertOk()
            ->assertJsonPath('data.stock.product_count', 1)
            ->assertJsonMissingPath('data.stock.inventory_value')
            ->assertJsonMissingPath('data.movements')
            ->assertJsonMissingPath('data.purchases')
            ->assertJsonStructure(['data' => ['today', 'restock_products', 'sales_today' => ['count', 'total_amount']]]);

        $this->dashboard($admin)
            ->assertOk()
            ->assertJsonStructure(['data' => ['stock' => ['inventory_value'], 'movements', 'purchases']]);
    }

    public function test_numbers_never_include_other_businesses(): void
    {
        $product = $this->productWithStock(5, ['purchase_price' => 1000, 'minimum_stock' => 5]);
        $this->createSale([$this->item($product, 1, 2000)]);

        $other = Business::factory()->create();
        $otherProduct = $this->productWithStock(40, ['purchase_price' => 999], $other);
        $this->productWithStock(0, [], $other);
        $this->createSale([$this->item($otherProduct, 3, 2000)], [], $other->owner);
        $this->createPurchase([$this->item($otherProduct, 1, 999)], [], $other->owner);

        $this->dashboard($this->owner)
            ->assertOk()
            ->assertJsonPath('data.stock.product_count', 1)
            ->assertJsonPath('data.stock.total_quantity', '4.00')
            ->assertJsonPath('data.stock.out_of_stock_count', 0)
            ->assertJsonPath('data.stock.inventory_value', '4000.00')
            ->assertJsonCount(1, 'data.restock_products')
            ->assertJsonPath('data.restock_products.0.id', $product->id)
            ->assertJsonPath('data.sales_today', ['count' => 1, 'total_amount' => '2000.00'])
            ->assertJsonPath('data.movements.out', ['quantity' => '1.00', 'count' => 1])
            ->assertJsonPath('data.purchases.draft_count', 0);

        $this->dashboard($other->owner)
            ->assertOk()
            ->assertJsonPath('data.stock.product_count', 2)
            ->assertJsonPath('data.stock.out_of_stock_count', 1)
            ->assertJsonPath('data.sales_today', ['count' => 1, 'total_amount' => '6000.00'])
            ->assertJsonPath('data.purchases.draft_count', 1);
    }

    public function test_requires_login(): void
    {
        $this->getJson('/api/v1/dashboard')->assertUnauthorized();
    }

    private function dashboard(User $user): TestResponse
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user))->getJson('/api/v1/dashboard');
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

    private function item(Product $product, int|float $quantity, int|float $unitPrice): array
    {
        return ['product_id' => $product->id, 'quantity' => $quantity, 'unit_price' => $unitPrice];
    }

    /** Menyimpan nota lewat API (default owner, tanggal hari ini) dan mengembalikan id-nya. */
    private function createSale(array $items, array $overrides = [], ?User $user = null): int
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))
            ->postJson('/api/v1/sales', [
                'sale_date' => '2026-12-21',
                'items' => $items,
                'idempotency_key' => (string) Str::uuid(),
                ...$overrides,
            ])
            ->assertCreated()
            ->json('data.id');
    }

    private function cancelSale(int $saleId): void
    {
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/sales/{$saleId}/cancel", ['reason' => 'Pembeli batal'])
            ->assertOk();
    }

    /** Membuat pembelian lewat API (default owner, tanggal hari ini) dan mengembalikan id-nya. */
    private function createPurchase(array $items, array $overrides = [], ?User $user = null): int
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))
            ->postJson('/api/v1/purchase-orders', [
                'supplier_id' => null,
                'purchase_date' => '2026-12-21',
                'items' => $items,
                'idempotency_key' => (string) Str::uuid(),
                ...$overrides,
            ])
            ->assertCreated()
            ->json('data.id');
    }

    private function cancelPurchase(int $purchaseId): void
    {
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/purchase-orders/{$purchaseId}/cancel", ['reason' => 'Salah input'])
            ->assertOk();
    }
}
