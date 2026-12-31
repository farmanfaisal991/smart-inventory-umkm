<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Enums\PurchaseStatus;
use App\Enums\SaleStatus;
use App\Enums\StockStatus;
use App\Models\Business;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\User;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Angka Beranda untuk bisnis aktif.
 *
 * Semua query memakai model ber-scope tenant, jadi data toko lain tidak ikut terhitung.
 * Bagian yang tidak diizinkan untuk role pengguna tidak dihitung dan tidak dikirim.
 * "Hari ini" mengikuti zona waktu toko, bukan zona waktu server.
 */
class DashboardService
{
    // Rentang kartu barang masuk/keluar dan grafik, termasuk hari ini.
    private const MOVEMENT_DAYS = 30;

    private const RESTOCK_LIMIT = 5;

    // Stok awal, penyesuaian opname, dan pembalikan tidak dihitung sebagai barang masuk/keluar.
    private const IN_TYPES = [MovementType::In, MovementType::Purchase];

    private const OUT_TYPES = [MovementType::Out, MovementType::Sale];

    public function __construct(private readonly KasbonService $kasbonService) {}

    public function summary(Business $business, User $user): array
    {
        $today = now($business->timezone)->toImmutable()->startOfDay();

        $summary = [
            'today' => $today->toDateString(),
            'stock' => $this->stockSummary($user),
            'restock_products' => $this->restockProducts(),
            'sales_today' => $this->salesToday($user, $today),
        ];

        // Arus barang memuat penjualan semua kasir, jadi mengikuti izin riwayat stok penuh.
        if ($user->can('stock.history.view_all')) {
            $summary['movements'] = $this->movementSummary($today);
        }

        if ($user->can('purchases.manage')) {
            $summary['purchases'] = $this->purchaseSummary($today);
        }

        // Total kasbon pelanggan yang belum dibayar.
        if ($user->can('customers.view')) {
            $summary['kasbon'] = $this->kasbonService->outstandingSummary();
        }

        return $summary;
    }

    /** Ringkasan stok produk aktif; nilai persediaan hanya untuk izin dashboard.view_value. */
    private function stockSummary(User $user): array
    {
        $byUnit = $this->activeProducts()
            ->selectRaw('unit, SUM(current_stock) AS quantity')
            ->groupBy('unit')
            // Satuan yang stoknya kosong semua tidak ikut dirinci.
            ->havingRaw('SUM(current_stock) > 0')
            ->orderByDesc('quantity')
            ->orderBy('unit')
            ->toBase()
            ->get();

        // Total = jumlah rincian per satuan, sehingga keduanya selalu cocok.
        $totalQuantity = $byUnit->reduce(
            fn (BigDecimal $sum, object $row) => $sum->plus($row->quantity),
            BigDecimal::zero(),
        );

        $stock = [
            'product_count' => $this->activeProducts()->count(),
            'total_quantity' => (string) $totalQuantity->toScale(2),
            'quantity_by_unit' => $byUnit
                ->map(fn (object $row) => [
                    'unit' => $row->unit,
                    'quantity' => (string) BigDecimal::of($row->quantity)->toScale(2),
                ])
                ->all(),
            'low_stock_count' => $this->activeProducts()->whereStockStatus(StockStatus::Low)->count(),
            'out_of_stock_count' => $this->activeProducts()->whereStockStatus(StockStatus::Out)->count(),
        ];

        if ($user->can('dashboard.view_value')) {
            // Estimasi dari harga beli acuan saat ini, bukan harga perolehan tiap barang.
            $value = $this->activeProducts()->sum(DB::raw('current_stock * purchase_price'));

            $stock['inventory_value'] = (string) BigDecimal::of($value)->toScale(2, RoundingMode::HalfUp);
        }

        return $stock;
    }

    /** Produk aktif yang habis atau hampir habis, paling mendesak lebih dulu. */
    private function restockProducts(): array
    {
        return $this->activeProducts()
            ->where(function (Builder $query) {
                $query->whereStockStatus(StockStatus::Out)
                    ->orWhere(fn (Builder $query) => $query->whereStockStatus(StockStatus::Low));
            })
            // Habis dulu, lalu sisa stok terkecil dibanding stok minimumnya.
            ->orderByRaw('current_stock > 0')
            ->orderByRaw('current_stock / NULLIF(minimum_stock, 0)')
            ->orderBy('name')
            ->orderBy('id')
            ->limit(self::RESTOCK_LIMIT)
            ->get()
            ->map(fn (Product $product) => [
                'id' => $product->id,
                'sku' => $product->sku,
                'name' => $product->name,
                'unit' => $product->unit,
                'current_stock' => $product->current_stock,
                'minimum_stock' => $product->minimum_stock,
                'stock_status' => [
                    'value' => $product->stockStatus()->value,
                    'label' => $product->stockStatus()->label(),
                ],
            ])
            ->all();
    }

    /** Nota selesai hari ini; tanpa sales.view_all hanya nota yang dicatat pengguna sendiri. */
    private function salesToday(User $user, CarbonImmutable $today): array
    {
        $sales = Sale::query()
            ->visibleTo($user)
            ->where('status', SaleStatus::Completed)
            ->where('sale_date', $today->toDateString());

        return [
            'count' => (clone $sales)->count(),
            'total_amount' => (string) BigDecimal::of($sales->sum('total_amount'))->toScale(2),
        ];
    }

    /**
     * Barang masuk dan keluar per hari menurut tanggal kejadian. Transaksi yang sudah
     * dibatalkan dianggap tidak terjadi, sedangkan baris pembaliknya tidak termasuk jenis
     * yang dihitung.
     */
    private function movementSummary(CarbonImmutable $today): array
    {
        $from = $today->subDays(self::MOVEMENT_DAYS - 1);

        $rows = StockMovement::query()
            ->whereIn('type', [...self::IN_TYPES, ...self::OUT_TYPES])
            ->whereBetween('movement_date', [$from->toDateString(), $today->toDateString()])
            ->whereDoesntHave('reversal')
            ->selectRaw('movement_date, type, SUM(quantity_change) AS quantity, COUNT(*) AS transactions')
            ->groupBy('movement_date', 'type')
            ->toBase()
            ->get();

        // Setiap tanggal selalu ada, termasuk hari tanpa transaksi (bernilai 0).
        $daily = [];
        foreach (CarbonPeriod::create($from, $today) as $date) {
            $daily[$date->toDateString()] = ['in' => BigDecimal::zero(), 'out' => BigDecimal::zero()];
        }

        $totals = [
            'in' => ['quantity' => BigDecimal::zero(), 'count' => 0],
            'out' => ['quantity' => BigDecimal::zero(), 'count' => 0],
        ];

        foreach ($rows as $row) {
            $direction = in_array(MovementType::from($row->type), self::IN_TYPES, true) ? 'in' : 'out';
            // Barang keluar tersimpan negatif; dikirim sebagai jumlah positif.
            $quantity = BigDecimal::of($row->quantity)->abs();

            $daily[$row->movement_date][$direction] = $daily[$row->movement_date][$direction]->plus($quantity);
            $totals[$direction]['quantity'] = $totals[$direction]['quantity']->plus($quantity);
            $totals[$direction]['count'] += (int) $row->transactions;
        }

        return [
            'date_from' => $from->toDateString(),
            'date_to' => $today->toDateString(),
            'in' => [
                'quantity' => (string) $totals['in']['quantity']->toScale(2),
                'count' => $totals['in']['count'],
            ],
            'out' => [
                'quantity' => (string) $totals['out']['quantity']->toScale(2),
                'count' => $totals['out']['count'],
            ],
            'daily' => collect($daily)
                ->map(fn (array $day, string $date) => [
                    'date' => $date,
                    'in' => (string) $day['in']->toScale(2),
                    'out' => (string) $day['out']->toScale(2),
                ])
                ->values()
                ->all(),
        ];
    }

    /** Pembelian selesai bulan ini (menurut tanggal pembelian) dan semua draft yang belum diselesaikan. */
    private function purchaseSummary(CarbonImmutable $today): array
    {
        $monthStart = $today->startOfMonth();

        $completed = PurchaseOrder::query()
            ->where('status', PurchaseStatus::Completed)
            ->whereBetween('purchase_date', [$monthStart->toDateString(), $today->toDateString()]);

        return [
            'month_start' => $monthStart->toDateString(),
            'completed_count' => (clone $completed)->count(),
            'completed_amount' => (string) BigDecimal::of($completed->sum('total_amount'))->toScale(2),
            'draft_count' => PurchaseOrder::query()->where('status', PurchaseStatus::Draft)->count(),
        ];
    }

    private function activeProducts(): Builder
    {
        return Product::query()->where('is_active', true);
    }
}
