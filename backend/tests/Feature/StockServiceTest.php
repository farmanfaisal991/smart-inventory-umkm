<?php

namespace Tests\Feature;

use App\Enums\MovementType;
use App\Models\Business;
use App\Models\Product;
use App\Services\StockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * StockService: pencatatan stock_movements dan pembaruan current_stock.
 */
class StockServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_records_exact_decimal_movement_outside_http_request(): void
    {
        // 18.00 UTC = 01.00 WIB keesokan harinya.
        $this->travelTo(Carbon::parse('2026-12-10 18:00:00', 'UTC'));
        $business = Business::factory()->create();
        $product = Product::factory()->for($business)->create(['current_stock' => 12.5]);

        // Tanpa request HTTP (mis. seeder): business_id diambil dari produk, created_by wajib diisi.
        $movement = app(StockService::class)->record(
            $product,
            MovementType::In,
            '0.25',
            ['notes' => 'Tambahan', 'created_by' => $business->owner_id],
        );

        $this->assertSame($business->id, $movement->business_id);
        $this->assertSame('12.50', $movement->stock_before);
        $this->assertSame('0.25', $movement->quantity_change);
        $this->assertSame('12.75', $movement->stock_after);
        $this->assertSame('2026-12-11', $movement->movement_date->toDateString());
        $this->assertSame('Tambahan', $movement->notes);
        $this->assertSame('12.75', $product->fresh()->current_stock);
    }
}
