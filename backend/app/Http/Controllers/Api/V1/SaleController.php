<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaleIndexRequest;
use App\Http\Requests\SaleRequest;
use App\Http\Resources\SaleResource;
use App\Models\Sale;
use App\Services\ActivityLogger;
use App\Services\SaleService;
use App\Support\CurrentBusiness;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Nota penjualan milik bisnis aktif.
 *
 * Logika stok dan nomor nota ada di SaleService. Nota bisnis lain menghasilkan 404 melalui
 * route model binding (BelongsToBusiness); tanpa izin sales.view_all, nota yang dicatat
 * pengguna lain juga 404.
 */
class SaleController extends Controller
{
    /**
     * GET /api/v1/sales
     *
     * Filter: status, date_from, date_to (tanggal penjualan), search (nomor nota atau nama pembeli).
     * Urutan: tanggal penjualan terbaru lebih dulu.
     */
    public function index(SaleIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->safe();
        $query = Sale::query()
            ->visibleTo($request->user())
            ->with('creator')
            ->withCount('items');

        if ($filters->filled('status')) {
            $query->where('status', $filters->input('status'));
        }

        if ($filters->filled('date_from')) {
            $query->where('sale_date', '>=', $filters->input('date_from'));
        }

        if ($filters->filled('date_to')) {
            $query->where('sale_date', '<=', $filters->input('date_to'));
        }

        if ($filters->filled('search')) {
            $query->search($filters->input('search'));
        }

        $sales = $query
            ->orderByDesc('sale_date')
            ->orderByDesc('id')
            ->paginate($filters->integer('per_page', 15))
            ->withQueryString();

        return SaleResource::collection($sales);
    }

    /**
     * POST /api/v1/sales
     *
     * Kiriman ulang dengan idempotency_key yang sama mendapat nota yang sudah ada (status 200)
     * tanpa mengurangi stok lagi.
     */
    public function store(SaleRequest $request, SaleService $saleService): JsonResponse
    {
        $sale = $saleService->create(
            app(CurrentBusiness::class)->business(),
            $request->saleAttributes(),
            $request->validated('items'),
            $request->validated('idempotency_key'),
        );

        if (! $sale->wasRecentlyCreated) {
            return response()->json([
                'message' => 'Penjualan ini sudah tersimpan sebelumnya.',
                'data' => $this->detail($sale),
            ]);
        }

        ActivityLogger::log('sale.created', "Mencatat penjualan {$sale->sale_number}", $sale);

        return response()->json([
            'message' => 'Penjualan berhasil disimpan. Stok sudah berkurang.',
            'data' => $this->detail($sale),
        ], 201);
    }

    /**
     * GET /api/v1/sales/{sale}
     */
    public function show(Request $request, Sale $sale): SaleResource
    {
        $this->ensureVisible($request, $sale);

        return $this->detail($sale);
    }

    /**
     * POST /api/v1/sales/{sale}/cancel
     *
     * Khusus izin sales.cancel (middleware route). Alasan wajib; stok setiap barang dikembalikan.
     */
    public function cancel(Request $request, Sale $sale, SaleService $saleService): JsonResponse
    {
        $data = $request->validate(
            ['reason' => ['required', 'string', 'max:255']],
            [],
            ['reason' => 'alasan pembatalan'],
        );

        $sale = $saleService->cancel($sale, $data['reason']);

        ActivityLogger::log(
            'sale.cancelled',
            "Membatalkan penjualan {$sale->sale_number}",
            $sale,
            ['reason' => $sale->cancel_reason],
        );

        return response()->json([
            'message' => 'Penjualan berhasil dibatalkan. Stok sudah dikembalikan.',
            'data' => $this->detail($sale),
        ]);
    }

    /** Nota yang tidak boleh dilihat diperlakukan seperti tidak ada (404), sama seperti data toko lain. */
    private function ensureVisible(Request $request, Sale $sale): void
    {
        abort_unless(
            Sale::query()->visibleTo($request->user())->whereKey($sale->getKey())->exists(),
            404,
        );
    }

    /** Detail lengkap untuk respons: barang (urut input) beserta produk dan jejak pengguna. */
    private function detail(Sale $sale): SaleResource
    {
        return new SaleResource($sale->load([
            'items' => fn ($query) => $query->orderBy('id'),
            'items.product',
            'customer',
            'creator',
            'canceller',
        ]));
    }
}
