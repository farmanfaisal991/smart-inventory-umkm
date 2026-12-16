<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PurchaseStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\PurchaseOrderIndexRequest;
use App\Http\Requests\PurchaseOrderRequest;
use App\Http\Resources\PurchaseOrderResource;
use App\Models\PurchaseOrder;
use App\Services\ActivityLogger;
use App\Services\PurchaseService;
use App\Support\CurrentBusiness;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

/**
 * Pembelian barang milik bisnis aktif.
 *
 * Logika status dan stok ada di PurchaseService. Pembelian bisnis lain menghasilkan 404
 * melalui route model binding (BelongsToBusiness).
 */
class PurchaseOrderController extends Controller
{
    /**
     * GET /api/v1/purchase-orders
     *
     * Filter: status, supplier_id, search (nomor pembelian atau nama supplier).
     * Urutan: tanggal pembelian terbaru lebih dulu.
     */
    public function index(PurchaseOrderIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->safe();
        $query = PurchaseOrder::query()->with('supplier')->withCount('items');

        if ($filters->filled('status')) {
            $query->where('status', $filters->input('status'));
        }

        if ($filters->filled('supplier_id')) {
            $query->where('supplier_id', $filters->integer('supplier_id'));
        }

        if ($filters->filled('search')) {
            $query->search($filters->input('search'));
        }

        $purchases = $query
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->paginate($filters->integer('per_page', 15))
            ->withQueryString();

        return PurchaseOrderResource::collection($purchases);
    }

    /**
     * POST /api/v1/purchase-orders
     *
     * Kiriman ulang dengan idempotency_key yang sama mendapat pembelian yang sudah ada
     * (status 200) tanpa membuat pembelian baru atau menambah stok lagi.
     */
    public function store(PurchaseOrderRequest $request, PurchaseService $purchaseService): JsonResponse
    {
        $complete = $request->boolean('complete');

        $purchase = $purchaseService->create(
            app(CurrentBusiness::class)->business(),
            $request->purchaseAttributes(),
            $request->validated('items'),
            $complete,
            $request->validated('idempotency_key'),
        );

        if (! $purchase->wasRecentlyCreated) {
            return response()->json([
                'message' => 'Pembelian ini sudah tersimpan sebelumnya.',
                'data' => $this->detail($purchase),
            ]);
        }

        ActivityLogger::log(
            $complete ? 'purchase.completed' : 'purchase.created',
            ($complete ? 'Membuat dan menyelesaikan' : 'Membuat draft') . " pembelian {$purchase->po_number}",
            $purchase,
        );

        return response()->json([
            'message' => $complete
                ? 'Pembelian berhasil disimpan dan diselesaikan. Stok sudah bertambah.'
                : 'Pembelian berhasil disimpan sebagai draft.',
            'data' => $this->detail($purchase),
        ], 201);
    }

    /**
     * GET /api/v1/purchase-orders/{purchaseOrder}
     */
    public function show(PurchaseOrder $purchaseOrder): PurchaseOrderResource
    {
        return $this->detail($purchaseOrder);
    }

    /**
     * PUT /api/v1/purchase-orders/{purchaseOrder}
     *
     * Hanya untuk draft; daftar barang diganti seluruhnya dengan yang dikirim.
     */
    public function update(
        PurchaseOrderRequest $request,
        PurchaseOrder $purchaseOrder,
        PurchaseService $purchaseService,
    ): JsonResponse {
        $complete = $request->boolean('complete');

        $purchase = $purchaseService->update(
            $purchaseOrder,
            $request->purchaseAttributes(),
            $request->validated('items'),
            $complete,
        );

        ActivityLogger::log(
            $complete ? 'purchase.completed' : 'purchase.updated',
            ($complete ? 'Mengubah dan menyelesaikan' : 'Mengubah draft') . " pembelian {$purchase->po_number}",
            $purchase,
        );

        return response()->json([
            'message' => $complete
                ? 'Pembelian berhasil diperbarui dan diselesaikan. Stok sudah bertambah.'
                : 'Draft pembelian berhasil diperbarui.',
            'data' => $this->detail($purchase),
        ]);
    }

    /**
     * POST /api/v1/purchase-orders/{purchaseOrder}/complete
     */
    public function complete(PurchaseOrder $purchaseOrder, PurchaseService $purchaseService): JsonResponse
    {
        $purchase = $purchaseService->complete($purchaseOrder);

        ActivityLogger::log('purchase.completed', "Menyelesaikan pembelian {$purchase->po_number}", $purchase);

        return response()->json([
            'message' => 'Pembelian berhasil diselesaikan. Stok sudah bertambah.',
            'data' => $this->detail($purchase),
        ]);
    }

    /**
     * POST /api/v1/purchase-orders/{purchaseOrder}/cancel
     *
     * Draft: owner/admin, alasan opsional. Selesai: khusus izin purchases.cancel_completed,
     * alasan wajib, stok dikembalikan. PurchaseService memeriksa ulang setelah pembelian dikunci.
     */
    public function cancel(
        Request $request,
        PurchaseOrder $purchaseOrder,
        PurchaseService $purchaseService,
    ): JsonResponse {
        $completed = $purchaseOrder->status === PurchaseStatus::Completed;

        if ($completed) {
            Gate::authorize('purchases.cancel_completed');
        }

        $data = $request->validate(
            ['reason' => [$completed ? 'required' : 'nullable', 'string', 'max:255']],
            [],
            ['reason' => 'alasan pembatalan'],
        );

        $purchase = $purchaseService->cancel(
            $purchaseOrder,
            $data['reason'] ?? null,
            $request->user()->can('purchases.cancel_completed'),
        );

        ActivityLogger::log(
            'purchase.cancelled',
            "Membatalkan pembelian {$purchase->po_number}",
            $purchase,
            array_filter(['reason' => $purchase->cancel_reason]),
        );

        return response()->json([
            // completed_at terisi berarti pembelian sempat selesai dan stoknya sudah dibalik.
            'message' => $purchase->completed_at
                ? 'Pembelian berhasil dibatalkan. Stok sudah dikembalikan.'
                : 'Pembelian berhasil dibatalkan.',
            'data' => $this->detail($purchase),
        ]);
    }

    /** Detail lengkap untuk respons: supplier, barang (urut input), dan jejak pengguna. */
    private function detail(PurchaseOrder $purchase): PurchaseOrderResource
    {
        return new PurchaseOrderResource($purchase->load([
            'supplier',
            'items' => fn($query) => $query->orderBy('id'),
            'items.product',
            'creator',
            'completer',
            'canceller',
        ]));
    }
}
