<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Enums\PurchaseStatus;
use App\Enums\SaleStatus;
use App\Enums\StockInReason;
use App\Enums\StockOutReason;
use App\Enums\StockStatus;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\User;
use App\Support\CurrentBusiness;
use App\Support\LikePattern;
use App\Support\ReportDefinition;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Definisi laporan untuk bisnis aktif. Semua query ber-scope tenant; laporan penjualan
 * memakai tabel item tanpa business_id, sehingga dibatasi eksplisit lewat sales.business_id.
 *
 * $filters: date_from, date_to (Y-m-d, sudah terisi untuk laporan bertanggal), search,
 * category_id, stock_status, type.
 */
class ReportService
{
    public const TYPES = ['inventory', 'low-stock', 'stock-in', 'stock-out', 'movements', 'purchases', 'sales'];

    // Laporan berdasarkan periode tanggal; laporan lain menunjukkan kondisi saat ini.
    public const DATED_TYPES = ['stock-in', 'stock-out', 'movements', 'purchases', 'sales'];

    public function definition(string $type, array $filters, User $user): ReportDefinition
    {
        return match ($type) {
            'inventory' => $this->inventory($filters, $user),
            'low-stock' => $this->lowStock($filters),
            'stock-in' => $this->transactions($filters, [MovementType::In, MovementType::Purchase], 'Barang masuk'),
            'stock-out' => $this->transactions($filters, [MovementType::Out, MovementType::Sale], 'Barang keluar'),
            'movements' => $this->movements($filters),
            'purchases' => $this->purchases($filters),
            'sales' => $this->sales($filters, $user),
        };
    }

    /** Persediaan produk aktif; harga beli dan nilai hanya untuk izin products.view_cost. */
    private function inventory(array $filters, User $user): ReportDefinition
    {
        $showCost = $user->can('products.view_cost');
        $base = $this->activeProducts($filters)
            ->when($filters['stock_status'] ?? null, fn (Builder $query, string $status) => $query->whereStockStatus(StockStatus::from($status)));

        $columns = [
            $this->column('sku', 'SKU'),
            $this->column('name', 'Produk'),
            $this->column('category', 'Kategori'),
            $this->column('unit', 'Satuan'),
            $this->column('current_stock', 'Stok', 'quantity'),
            $this->column('minimum_stock', 'Stok minimum', 'quantity'),
            $this->column('status', 'Status'),
        ];

        if ($showCost) {
            $columns[] = $this->column('purchase_price', 'Harga beli', 'money');
            $columns[] = $this->column('value', 'Nilai persediaan', 'money');
        }

        return new ReportDefinition(
            'Laporan persediaan',
            $columns,
            (clone $base)->with('category')->orderBy('name')->orderBy('id'),
            fn (Product $product) => array_filter([
                'sku' => $product->sku,
                'name' => $product->name,
                'category' => $product->category?->name ?? 'Tanpa kategori',
                'unit' => $product->unit,
                'current_stock' => $product->current_stock,
                'minimum_stock' => $product->minimum_stock,
                'status' => $product->stockStatus()->label(),
                'purchase_price' => $showCost ? $product->purchase_price : null,
                'value' => $showCost ? $this->decimal(BigDecimal::of($product->current_stock)->multipliedBy($product->purchase_price)) : null,
            ], fn ($value) => $value !== null),
            fn () => array_values(array_filter([
                $this->summaryItem('Jumlah produk', (clone $base)->count(), 'number'),
                $this->summaryItem('Total stok (gabungan satuan)', $this->decimal((clone $base)->sum('current_stock')), 'quantity'),
                $showCost
                    ? $this->summaryItem('Nilai persediaan', $this->decimal((clone $base)->sum(DB::raw('current_stock * purchase_price'))), 'money')
                    : null,
            ])),
        );
    }

    /** Produk aktif yang habis atau hampir habis, paling mendesak lebih dulu. */
    private function lowStock(array $filters): ReportDefinition
    {
        $base = $this->activeProducts($filters)->where(function (Builder $query) {
            $query->whereStockStatus(StockStatus::Out)
                ->orWhere(fn (Builder $query) => $query->whereStockStatus(StockStatus::Low));
        });

        return new ReportDefinition(
            'Laporan stok menipis',
            [
                $this->column('sku', 'SKU'),
                $this->column('name', 'Produk'),
                $this->column('category', 'Kategori'),
                $this->column('unit', 'Satuan'),
                $this->column('current_stock', 'Stok', 'quantity'),
                $this->column('minimum_stock', 'Stok minimum', 'quantity'),
                $this->column('shortage', 'Kekurangan', 'quantity'),
                $this->column('status', 'Status'),
            ],
            (clone $base)->with('category')
                ->orderByRaw('current_stock > 0')
                ->orderByRaw('current_stock / NULLIF(minimum_stock, 0)')
                ->orderBy('name')
                ->orderBy('id'),
            function (Product $product) {
                $shortage = BigDecimal::of($product->minimum_stock)->minus($product->current_stock);

                return [
                    'sku' => $product->sku,
                    'name' => $product->name,
                    'category' => $product->category?->name ?? 'Tanpa kategori',
                    'unit' => $product->unit,
                    'current_stock' => $product->current_stock,
                    'minimum_stock' => $product->minimum_stock,
                    'shortage' => (string) ($shortage->isNegative() ? BigDecimal::zero() : $shortage)->toScale(2),
                    'status' => $product->stockStatus()->label(),
                ];
            },
            fn () => [
                $this->summaryItem('Perlu diisi ulang', (clone $base)->count(), 'number'),
                $this->summaryItem('Habis', (clone $base)->whereStockStatus(StockStatus::Out)->count(), 'number'),
                $this->summaryItem('Hampir habis', (clone $base)->whereStockStatus(StockStatus::Low)->count(), 'number'),
            ],
        );
    }

    /**
     * Barang masuk atau keluar dalam periode. Sama dengan Beranda: transaksi yang sudah
     * dibatalkan dan baris pembaliknya tidak dihitung.
     *
     * @param  list<MovementType>  $types
     */
    private function transactions(array $filters, array $types, string $title): ReportDefinition
    {
        $base = StockMovement::query()
            ->whereIn('type', $types)
            ->whereBetween('movement_date', [$filters['date_from'], $filters['date_to']])
            ->whereDoesntHave('reversal')
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->searchProduct($search));

        return new ReportDefinition(
            "Laporan {$title}",
            [
                $this->column('date', 'Tanggal', 'date'),
                $this->column('sku', 'SKU'),
                $this->column('product', 'Produk'),
                $this->column('type', 'Jenis'),
                $this->column('detail', 'Alasan / sumber'),
                $this->column('quantity', 'Jumlah', 'quantity'),
                $this->column('unit', 'Satuan'),
                $this->column('recorded_by', 'Dicatat oleh'),
                $this->column('notes', 'Catatan'),
            ],
            (clone $base)
                ->with(['product', 'creator', 'purchaseOrder:id,po_number', 'sale:id,sale_number'])
                ->orderByDesc('movement_date')
                ->orderByDesc('id'),
            fn (StockMovement $movement) => [
                'date' => $movement->movement_date->toDateString(),
                'sku' => $movement->product->sku,
                'product' => $movement->product->name,
                'type' => $movement->type->label(),
                'detail' => $this->movementDetail($movement),
                'quantity' => (string) BigDecimal::of($movement->quantity_change)->abs()->toScale(2),
                'unit' => $movement->product->unit,
                'recorded_by' => $movement->creator->name,
                'notes' => $movement->notes ?? '',
            ],
            fn () => [
                $this->summaryItem('Jumlah transaksi', (clone $base)->count(), 'number'),
                $this->summaryItem('Total barang (gabungan satuan)', $this->decimal((clone $base)->sum(DB::raw('ABS(quantity_change)'))), 'quantity'),
            ],
        );
    }

    /** Seluruh pergerakan stok dalam periode, sama seperti halaman Riwayat Stok. */
    private function movements(array $filters): ReportDefinition
    {
        $base = StockMovement::query()
            ->whereBetween('movement_date', [$filters['date_from'], $filters['date_to']])
            ->when($filters['type'] ?? null, fn (Builder $query, string $type) => $query->where('type', $type))
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->searchProduct($search));

        return new ReportDefinition(
            'Laporan pergerakan stok',
            [
                $this->column('date', 'Tanggal', 'date'),
                $this->column('sku', 'SKU'),
                $this->column('product', 'Produk'),
                $this->column('type', 'Jenis'),
                $this->column('detail', 'Alasan / sumber'),
                $this->column('change', 'Perubahan', 'signed'),
                $this->column('stock_before', 'Stok sebelum', 'quantity'),
                $this->column('stock_after', 'Stok sesudah', 'quantity'),
                $this->column('unit', 'Satuan'),
                $this->column('recorded_by', 'Dicatat oleh'),
                $this->column('notes', 'Catatan'),
            ],
            (clone $base)
                ->with(['product', 'creator', 'purchaseOrder:id,po_number', 'sale:id,sale_number', 'stockOpname:id,opname_number'])
                ->orderByDesc('id'),
            fn (StockMovement $movement) => [
                'date' => $movement->movement_date->toDateString(),
                'sku' => $movement->product->sku,
                'product' => $movement->product->name,
                'type' => $movement->type->label(),
                'detail' => $this->movementDetail($movement),
                'change' => $movement->quantity_change,
                'stock_before' => $movement->stock_before,
                'stock_after' => $movement->stock_after,
                'unit' => $movement->product->unit,
                'recorded_by' => $movement->creator->name,
                'notes' => $movement->notes ?? '',
            ],
            fn () => [
                $this->summaryItem('Jumlah pergerakan', (clone $base)->count(), 'number'),
                $this->summaryItem('Total bertambah', $this->decimal((clone $base)->where('quantity_change', '>', 0)->sum('quantity_change')), 'quantity'),
                $this->summaryItem('Total berkurang', $this->decimal((clone $base)->where('quantity_change', '<', 0)->sum(DB::raw('ABS(quantity_change)'))), 'quantity'),
            ],
        );
    }

    /** Pembelian yang selesai dalam periode (menurut tanggal pembelian). */
    private function purchases(array $filters): ReportDefinition
    {
        $base = PurchaseOrder::query()
            ->where('status', PurchaseStatus::Completed)
            ->whereBetween('purchase_date', [$filters['date_from'], $filters['date_to']])
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->search($search));

        return new ReportDefinition(
            'Laporan pembelian',
            [
                $this->column('date', 'Tanggal', 'date'),
                $this->column('po_number', 'No. pembelian'),
                $this->column('supplier', 'Supplier'),
                $this->column('items_count', 'Jumlah barang', 'number'),
                $this->column('total_amount', 'Total', 'money'),
                $this->column('completed_by', 'Diselesaikan oleh'),
            ],
            (clone $base)
                ->with(['supplier', 'completer'])
                ->withCount('items')
                ->orderByDesc('purchase_date')
                ->orderByDesc('id'),
            fn (PurchaseOrder $purchase) => [
                'date' => $purchase->purchase_date->toDateString(),
                'po_number' => $purchase->po_number,
                'supplier' => $purchase->supplier?->name ?? 'Tanpa supplier',
                'items_count' => $purchase->items_count,
                'total_amount' => $purchase->total_amount,
                'completed_by' => $purchase->completer?->name ?? '',
            ],
            fn () => [
                $this->summaryItem('Jumlah pembelian', (clone $base)->count(), 'number'),
                $this->summaryItem('Total pembelian', $this->decimal((clone $base)->sum('total_amount')), 'money'),
            ],
        );
    }

    /**
     * Penjualan per produk dari nota selesai dalam periode. Perkiraan laba = omzet - jumlah
     * (kuantitas x harga beli saat transaksi), sama dengan perhitungan di detail nota.
     */
    private function sales(array $filters, User $user): ReportDefinition
    {
        $showProfit = $user->can('products.view_cost');
        $businessId = app(CurrentBusiness::class)->id();

        $query = DB::table('sale_items')
            ->join('sales', 'sales.id', '=', 'sale_items.sale_id')
            ->join('products', 'products.id', '=', 'sale_items.product_id')
            ->where('sales.business_id', $businessId)
            ->where('sales.status', SaleStatus::Completed->value)
            ->whereBetween('sales.sale_date', [$filters['date_from'], $filters['date_to']])
            ->when($filters['search'] ?? null, function ($query, string $search) {
                $pattern = LikePattern::contains($search);
                $query->where(fn ($query) => $query->where('products.name', 'like', $pattern)->orWhere('products.sku', 'like', $pattern));
            })
            ->groupBy('sale_items.product_id', 'products.sku', 'products.name', 'products.unit')
            ->select('products.sku', 'products.name', 'products.unit')
            ->selectRaw('SUM(sale_items.quantity) AS quantity')
            ->selectRaw('SUM(sale_items.subtotal) AS revenue')
            ->selectRaw('SUM(ROUND(sale_items.quantity * sale_items.unit_cost, 2)) AS cost')
            ->orderByDesc('revenue')
            ->orderBy('products.name');

        $columns = [
            $this->column('sku', 'SKU'),
            $this->column('name', 'Produk'),
            $this->column('unit', 'Satuan'),
            $this->column('quantity', 'Terjual', 'quantity'),
            $this->column('revenue', 'Omzet', 'money'),
        ];

        if ($showProfit) {
            $columns[] = $this->column('profit', 'Perkiraan laba', 'money');
        }

        return new ReportDefinition(
            'Laporan penjualan',
            $columns,
            $query,
            fn (object $row) => array_filter([
                'sku' => $row->sku,
                'name' => $row->name,
                'unit' => $row->unit,
                'quantity' => $this->decimal($row->quantity),
                'revenue' => $this->decimal($row->revenue),
                'profit' => $showProfit ? $this->decimal(BigDecimal::of($row->revenue)->minus($row->cost)) : null,
            ], fn ($value) => $value !== null),
            function () use ($query, $filters, $showProfit) {
                $totals = DB::query()->fromSub((clone $query)->reorder(), 'per_product')
                    ->selectRaw('COALESCE(SUM(revenue), 0) AS revenue, COALESCE(SUM(cost), 0) AS cost')
                    ->first();

                return array_values(array_filter([
                    $this->summaryItem(
                        'Jumlah nota',
                        Sale::query()
                            ->where('status', SaleStatus::Completed)
                            ->whereBetween('sale_date', [$filters['date_from'], $filters['date_to']])
                            ->count(),
                        'number',
                    ),
                    $this->summaryItem('Total omzet', $this->decimal($totals->revenue), 'money'),
                    $showProfit
                        ? $this->summaryItem('Perkiraan laba', $this->decimal(BigDecimal::of($totals->revenue)->minus($totals->cost)), 'money')
                        : null,
                ]));
            },
        );
    }

    private function activeProducts(array $filters): Builder
    {
        return Product::query()
            ->where('is_active', true)
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->search($search))
            ->when($filters['category_id'] ?? null, fn (Builder $query, int $id) => $query->where('category_id', $id));
    }

    /** Alasan stok masuk/keluar, atau nomor dokumen asal (PO, nota, opname). */
    private function movementDetail(StockMovement $movement): string
    {
        if ($movement->reason) {
            $reason = $movement->type === MovementType::Out
                ? StockOutReason::tryFrom($movement->reason)
                : StockInReason::tryFrom($movement->reason);

            return $reason?->label() ?? $movement->reason;
        }

        return $movement->purchaseOrder?->po_number
            ?? $movement->sale?->sale_number
            ?? ($movement->relationLoaded('stockOpname') ? $movement->stockOpname?->opname_number : null)
            ?? '';
    }

    private function column(string $key, string $label, string $type = 'text'): array
    {
        return ['key' => $key, 'label' => $label, 'type' => $type];
    }

    private function summaryItem(string $label, mixed $value, string $type): array
    {
        return ['label' => $label, 'value' => $value, 'type' => $type];
    }

    // Angka desimal sebagai string 2 angka di belakang koma (tanpa galat pembulatan float).
    private function decimal(mixed $value): string
    {
        return (string) BigDecimal::of($value ?: 0)->toScale(2, RoundingMode::HalfUp);
    }
}
