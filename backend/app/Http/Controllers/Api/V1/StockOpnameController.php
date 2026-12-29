<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StockOpnameIndexRequest;
use App\Http\Requests\StockOpnameRequest;
use App\Http\Resources\StockOpnameResource;
use App\Models\StockOpname;
use App\Services\ActivityLogger;
use App\Services\StockOpnameService;
use App\Support\CurrentBusiness;
use App\Support\LikePattern;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Stock opname milik bisnis aktif. Logika status dan stok ada di StockOpnameService;
 * opname bisnis lain menghasilkan 404 melalui route model binding (BelongsToBusiness).
 */
class StockOpnameController extends Controller
{
    /**
     * GET /api/v1/stock-opnames
     *
     * Filter: status, search (nomor opname). Terbaru lebih dulu.
     */
    public function index(StockOpnameIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->safe();
        $query = StockOpname::query()
            ->with(['creator', 'completer'])
            ->withCount([
                'items',
                'items as differences_count' => fn ($query) => $query->where('difference', '!=', 0),
            ]);

        if ($filters->filled('status')) {
            $query->where('status', $filters->input('status'));
        }

        if ($filters->filled('search')) {
            $query->where('opname_number', 'like', LikePattern::contains($filters->input('search')));
        }

        $opnames = $query
            ->orderByDesc('id')
            ->paginate($filters->integer('per_page', 15))
            ->withQueryString();

        return StockOpnameResource::collection($opnames);
    }

    /**
     * POST /api/v1/stock-opnames
     *
     * complete=true menyimpan dan langsung menyesuaikan stok dalam satu transaksi.
     */
    public function store(StockOpnameRequest $request, StockOpnameService $opnameService): JsonResponse
    {
        $complete = $request->boolean('complete');

        $opname = $opnameService->create(
            app(CurrentBusiness::class)->business(),
            $request->opnameAttributes(),
            $request->validated('items'),
            $complete,
        );

        $this->logChange($opname, $complete ? 'completed' : 'created');

        return response()->json([
            'message' => $complete
                ? 'Opname berhasil disimpan. Stok sudah disesuaikan dengan hasil hitung fisik.'
                : 'Opname berhasil disimpan sebagai draft.',
            'data' => $this->detail($opname),
        ], 201);
    }

    /**
     * GET /api/v1/stock-opnames/{stockOpname}
     */
    public function show(StockOpname $stockOpname): StockOpnameResource
    {
        return $this->detail($stockOpname);
    }

    /**
     * PUT /api/v1/stock-opnames/{stockOpname}
     *
     * Hanya untuk draft; daftar produk diganti seluruhnya dengan yang dikirim.
     */
    public function update(
        StockOpnameRequest $request,
        StockOpname $stockOpname,
        StockOpnameService $opnameService,
    ): JsonResponse {
        $complete = $request->boolean('complete');

        $opname = $opnameService->update(
            $stockOpname,
            $request->opnameAttributes(),
            $request->validated('items'),
            $complete,
        );

        $this->logChange($opname, $complete ? 'completed' : 'updated');

        return response()->json([
            'message' => $complete
                ? 'Opname berhasil diperbarui. Stok sudah disesuaikan dengan hasil hitung fisik.'
                : 'Draft opname berhasil diperbarui.',
            'data' => $this->detail($opname),
        ]);
    }

    /**
     * POST /api/v1/stock-opnames/{stockOpname}/complete
     */
    public function complete(StockOpname $stockOpname, StockOpnameService $opnameService): JsonResponse
    {
        $opname = $opnameService->complete($stockOpname);

        $this->logChange($opname, 'completed');

        return response()->json([
            'message' => 'Stok berhasil disesuaikan dengan hasil hitung fisik.',
            'data' => $this->detail($opname),
        ]);
    }

    /**
     * DELETE /api/v1/stock-opnames/{stockOpname}
     *
     * Hanya draft; opname yang sudah menyesuaikan stok tetap tersimpan sebagai jejak.
     */
    public function destroy(StockOpname $stockOpname, StockOpnameService $opnameService): JsonResponse
    {
        $opnameService->delete($stockOpname);

        ActivityLogger::log('opname.deleted', "Menghapus draft opname {$stockOpname->opname_number}", $stockOpname);

        return response()->json(['message' => 'Draft opname berhasil dihapus.']);
    }

    private function logChange(StockOpname $opname, string $action): void
    {
        $description = match ($action) {
            'created' => 'Membuat draft opname',
            'updated' => 'Mengubah draft opname',
            'completed' => 'Menyesuaikan stok dari opname',
        };

        ActivityLogger::log("opname.{$action}", "{$description} {$opname->opname_number}", $opname);
    }

    /** Detail untuk respons: produk (urut input) dan jejak pengguna. */
    private function detail(StockOpname $opname): StockOpnameResource
    {
        return new StockOpnameResource($opname->load([
            'items' => fn ($query) => $query->orderBy('id'),
            'items.product',
            'creator',
            'completer',
        ])->loadCount([
            'items',
            'items as differences_count' => fn ($query) => $query->where('difference', '!=', 0),
        ]));
    }
}
