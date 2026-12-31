<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\Business;
use App\Models\Category;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use App\Services\StockService;
use App\Support\XlsxReader;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;
use ZipArchive;

/** API laporan (/reports/{type}) dan ekspor Excel. */
class ReportTest extends TestCase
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

    public function test_inventory_report_lists_active_products_with_value(): void
    {
        $category = Category::factory()->for($this->business)->create(['name' => 'Sembako']);
        $this->productWithStock(10, ['name' => 'Beras', 'sku' => 'BRS', 'purchase_price' => 1000, 'minimum_stock' => 5, 'category_id' => $category->id]);
        $this->productWithStock(2, ['name' => 'Gula', 'sku' => 'GLA', 'purchase_price' => 2500, 'minimum_stock' => 5]);
        $this->productWithStock(9, ['name' => 'Kopi'])->forceFill(['is_active' => false])->save();
        $this->productWithStock(4, ['name' => 'Teh'])->delete();

        $this->report('inventory')
            ->assertOk()
            ->assertJsonPath('title', 'Laporan persediaan')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0', [
                'sku' => 'BRS',
                'name' => 'Beras',
                'category' => 'Sembako',
                'unit' => Product::where('sku', 'BRS')->value('unit'),
                'current_stock' => '10.00',
                'minimum_stock' => '5.00',
                'status' => 'Aman',
                'purchase_price' => '1000.00',
                'value' => '10000.00',
            ])
            ->assertJsonPath('data.1.category', 'Tanpa kategori')
            ->assertJsonPath('data.1.status', 'Hampir habis')
            ->assertJsonPath('summary', [
                ['label' => 'Jumlah produk', 'value' => 2, 'type' => 'number'],
                ['label' => 'Total stok (gabungan satuan)', 'value' => '12.00', 'type' => 'quantity'],
                ['label' => 'Nilai persediaan', 'value' => '15000.00', 'type' => 'money'],
            ]);

        $this->report('inventory', ['stock_status' => 'low'])->assertJsonPath('meta.total', 1);
        $this->report('inventory', ['category_id' => $category->id])->assertJsonPath('meta.total', 1);
        $this->report('inventory', ['search' => 'gla'])->assertJsonPath('data.0.name', 'Gula');
    }

    public function test_staff_cannot_open_reports_and_admin_cannot_open_the_purchase_report(): void
    {
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        $admin = $this->createMember($this->business, BusinessRole::Admin);

        $this->report('inventory', [], $staff)->assertForbidden();
        $this->report('inventory', [], $admin)->assertOk();
        $this->report('purchases', [], $admin)->assertForbidden();
        $this->report('purchases')->assertOk();
    }

    public function test_low_stock_report_lists_the_most_urgent_first_with_shortage(): void
    {
        $nearlyGone = $this->productWithStock(1, ['minimum_stock' => 10]);
        $low = $this->productWithStock(4, ['minimum_stock' => 5]);
        $empty = $this->productWithStock(0, ['minimum_stock' => 5]);
        $this->productWithStock(30, ['minimum_stock' => 5]);

        $this->report('low-stock')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('data.0.name', $empty->name)
            ->assertJsonPath('data.0.shortage', '5.00')
            ->assertJsonPath('data.1.name', $nearlyGone->name)
            ->assertJsonPath('data.1.shortage', '9.00')
            ->assertJsonPath('data.2.name', $low->name)
            ->assertJsonPath('summary.1', ['label' => 'Habis', 'value' => 1, 'type' => 'number']);
    }

    public function test_stock_in_and_out_reports_follow_the_period_and_skip_cancelled_transactions(): void
    {
        $product = $this->productWithStock(100);
        $this->record($product, MovementType::In, 5, ['reason' => 'supplier_bonus', 'movement_date' => '2026-12-10']);
        $this->record($product, MovementType::In, 7, ['reason' => 'production', 'movement_date' => '2026-11-30']);
        $this->record($product, MovementType::Out, -2, ['reason' => 'damaged', 'movement_date' => '2026-12-15']);
        $purchaseNumber = $this->createPurchase([$this->item($product, 4, 5000)], ['purchase_date' => '2026-12-20', 'complete' => true])['po_number'];
        $saleNumber = $this->createSale([$this->item($product, 3, 7500)])['sale_number'];

        $cancelledOut = $this->record($product, MovementType::Out, -1, ['reason' => 'lost', 'movement_date' => '2026-12-16']);
        app(StockService::class)->reverse($cancelledOut, ['notes' => 'Salah catat', 'created_by' => $this->owner->id]);
        $this->cancelSale($this->createSale([$this->item($product, 1, 7500)])['id']);

        $this->report('stock-in')
            ->assertOk()
            ->assertJsonPath('filters.date_from', '2026-12-01')
            ->assertJsonPath('filters.date_to', '2026-12-29')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.date', '2026-12-20')
            ->assertJsonPath('data.0.type', 'Pembelian')
            ->assertJsonPath('data.0.detail', $purchaseNumber)
            ->assertJsonPath('data.0.quantity', '4.00')
            ->assertJsonPath('data.1.detail', 'Bonus dari supplier')
            ->assertJsonPath('summary', [
                ['label' => 'Jumlah transaksi', 'value' => 2, 'type' => 'number'],
                ['label' => 'Total barang (gabungan satuan)', 'value' => '9.00', 'type' => 'quantity'],
            ]);

        $this->report('stock-in', ['date_from' => '2026-11-01'])->assertJsonPath('meta.total', 3);

        $this->report('stock-out')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.type', 'Penjualan')
            ->assertJsonPath('data.0.detail', $saleNumber)
            ->assertJsonPath('data.0.quantity', '3.00')
            ->assertJsonPath('data.1.detail', 'Rusak / cacat')
            ->assertJsonPath('summary.1.value', '5.00');
    }

    public function test_movements_report_shows_signed_changes_and_filters_by_type(): void
    {
        $product = $this->productWithStock(10);
        $this->record($product, MovementType::Out, -2, ['reason' => 'damaged']);

        $this->report('movements')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.change', '-2.00')
            ->assertJsonPath('data.0.stock_before', '10.00')
            ->assertJsonPath('data.0.stock_after', '8.00');

        $this->report('movements', ['type' => 'initial'])
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.type', 'Stok awal');
    }

    public function test_purchase_report_counts_completed_purchases_in_the_period(): void
    {
        $product = $this->productWithStock(10);
        $this->createPurchase([$this->item($product, 2, 15000)], ['complete' => true]);
        $this->createPurchase([$this->item($product, 1, 10000)], ['purchase_date' => '2026-12-05', 'complete' => true]);
        $this->createPurchase([$this->item($product, 1, 9000)], ['purchase_date' => '2026-11-30', 'complete' => true]);
        $this->createPurchase([$this->item($product, 1, 1000)]);

        $this->report('purchases')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.total_amount', '30000.00')
            ->assertJsonPath('data.0.supplier', 'Tanpa supplier')
            ->assertJsonPath('data.0.items_count', 1)
            ->assertJsonPath('summary.1.value', '40000.00');
    }

    public function test_sales_report_groups_completed_sales_by_product_with_profit(): void
    {
        $rice = $this->productWithStock(20, ['name' => 'Beras', 'purchase_price' => 5000]);
        $sugar = $this->productWithStock(20, ['name' => 'Gula', 'purchase_price' => 2000]);
        $this->createSale([$this->item($rice, 2, 7500), $this->item($sugar, 1, 3000)]);
        $this->createSale([$this->item($rice, 1, 8000)]);
        $this->cancelSale($this->createSale([$this->item($rice, 5, 7500)])['id']);

        $other = Business::factory()->create();
        $otherProduct = $this->productWithStock(5, [], $other);
        $this->createSale([$this->item($otherProduct, 1, 99000)], [], $other->owner);

        $this->report('sales')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0', [
                'sku' => $rice->sku,
                'name' => 'Beras',
                'unit' => $rice->unit,
                'quantity' => '3.00',
                'revenue' => '23000.00',
                'profit' => '8000.00',
            ])
            ->assertJsonPath('data.1.profit', '1000.00')
            ->assertJsonPath('summary', [
                ['label' => 'Jumlah nota', 'value' => 2, 'type' => 'number'],
                ['label' => 'Total omzet', 'value' => '26000.00', 'type' => 'money'],
                ['label' => 'Perkiraan laba', 'value' => '9000.00', 'type' => 'money'],
            ]);
    }

    public function test_excel_export_matches_the_report(): void
    {
        $this->productWithStock(12.5, ['name' => 'Beras', 'sku' => 'BRS', 'unit' => 'kg', 'purchase_price' => 1000.5, 'minimum_stock' => 5]);
        // Produk toko lain tidak boleh ikut terekspor.
        $this->productWithStock(3, ['name' => 'Kemeja Toko Lain'], Business::factory()->create());

        $response = $this->report('inventory', [], null, '/export')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            ->assertDownload('laporan-inventory-2026-12-29.xlsx');

        $rows = $this->excelRows($response->getContent());

        $this->assertSame(
            ['SKU', 'Produk', 'Kategori', 'Satuan', 'Stok', 'Stok minimum', 'Status', 'Harga beli', 'Nilai persediaan'],
            $rows[1],
        );
        // Angka tersimpan sebagai angka, sehingga tampil benar di Excel berbahasa apa pun.
        $this->assertSame(['BRS', 'Beras', 'Tanpa kategori', 'kg', 12.5, 5.0, 'Aman', 1000.5, 12506.25], $rows[2]);
        $this->assertCount(2, $rows);
    }

    public function test_excel_export_keeps_formula_like_text_as_plain_text(): void
    {
        $product = $this->productWithStock(10, ['name' => '=HYPERLINK("http://contoh.test")', 'sku' => 'RUMUS']);
        $this->record($product, MovementType::Out, -2, ['reason' => 'damaged', 'notes' => '@SUM(1+1)']);

        $content = $this->report('movements', [], null, '/export')->assertOk()->getContent();
        $rows = $this->excelRows($content);

        $this->assertContains('=HYPERLINK("http://contoh.test")', $rows[2]);
        $this->assertContains('@SUM(1+1)', $rows[2]);
        // Angka negatif tetap angka.
        $this->assertContains(-2.0, $rows[2]);
        // Teks disimpan sebagai teks biasa (inlineStr), bukan rumus (<f>), jadi tidak dijalankan Excel.
        $this->assertStringNotContainsString('<f>', $this->excelSheetXml($content));
    }

    public function test_unknown_report_and_reversed_period_are_rejected(): void
    {
        $this->report('profit')->assertNotFound();
        $this->report('stock-in', ['date_from' => '2026-12-20', 'date_to' => '2026-12-01'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date_to' => 'Tanggal akhir tidak boleh sebelum tanggal awal.']);
    }

    private function report(string $type, array $query = [], ?User $user = null, string $suffix = ''): TestResponse
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))
            ->getJson("/api/v1/reports/{$type}{$suffix}?".http_build_query($query));
    }

    /** Isi file Excel hasil ekspor: nomor baris => nilai sel. */
    private function excelRows(string $content): array
    {
        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        file_put_contents($path, $content);

        try {
            return array_map('array_values', XlsxReader::rows($path));
        } finally {
            unlink($path);
        }
    }

    private function excelSheetXml(string $content): string
    {
        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        file_put_contents($path, $content);
        $zip = new ZipArchive;
        $zip->open($path);
        $xml = (string) $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        unlink($path);

        return $xml;
    }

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

    private function createSale(array $items, array $overrides = [], ?User $user = null): array
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))
            ->postJson('/api/v1/sales', [
                'sale_date' => '2026-12-29',
                'items' => $items,
                'idempotency_key' => (string) Str::uuid(),
                ...$overrides,
            ])
            ->assertCreated()
            ->json('data');
    }

    private function cancelSale(int $saleId): void
    {
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/sales/{$saleId}/cancel", ['reason' => 'Pembeli batal'])
            ->assertOk();
    }

    private function createPurchase(array $items, array $overrides = []): array
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/purchase-orders', [
                'supplier_id' => null,
                'purchase_date' => '2026-12-29',
                'items' => $items,
                'idempotency_key' => (string) Str::uuid(),
                ...$overrides,
            ])
            ->assertCreated()
            ->json('data');
    }
}
