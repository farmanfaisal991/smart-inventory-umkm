<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SupplierIndexRequest;
use App\Http\Requests\SupplierRequest;
use App\Http\Resources\SupplierResource;
use App\Models\Supplier;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Arr;

/**
 * Supplier (pemasok) milik bisnis aktif.
 *
 * Query otomatis dibatasi ke bisnis aktif (BelongsToBusiness). Supplier bisnis lain
 * dan supplier yang diarsipkan menghasilkan 404 melalui route model binding,
 * kecuali route pemulihan yang memakai withTrashed().
 */
class SupplierController extends Controller
{
    /**
     * GET /api/v1/suppliers
     *
     * Filter: search (nama, nama kontak, atau telepon) dan status=archived.
     */
    public function index(SupplierIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->safe();
        $query = Supplier::query();

        if ($filters->filled('search')) {
            $query->search($filters->input('search'));
        }

        if ($filters->input('status') === 'archived') {
            $query->onlyTrashed();
        }

        $suppliers = $query
            ->orderBy('name')
            ->orderBy('id')
            ->paginate($filters->integer('per_page', 15))
            ->withQueryString();

        return SupplierResource::collection($suppliers);
    }

    /**
     * POST /api/v1/suppliers
     */
    public function store(SupplierRequest $request): JsonResponse
    {
        $supplier = Supplier::create($request->validated());

        ActivityLogger::log('supplier.created', "Menambahkan supplier {$supplier->name}", $supplier);

        return response()->json([
            'message' => 'Supplier berhasil ditambahkan.',
            'data' => new SupplierResource($supplier),
        ], 201);
    }

    /**
     * GET /api/v1/suppliers/{supplier}
     */
    public function show(Supplier $supplier): SupplierResource
    {
        return new SupplierResource($supplier);
    }

    /**
     * PUT /api/v1/suppliers/{supplier}
     */
    public function update(SupplierRequest $request, Supplier $supplier): JsonResponse
    {
        $original = $supplier->getOriginal();

        $supplier->update($request->validated());

        $changed = array_keys(Arr::except($supplier->getChanges(), 'updated_at'));

        if ($changed !== []) {
            ActivityLogger::log('supplier.updated', "Mengubah supplier {$supplier->name}", $supplier, [
                'before' => Arr::only($original, $changed),
                'after' => $supplier->only($changed),
            ]);
        }

        return response()->json([
            'message' => 'Supplier berhasil diperbarui.',
            'data' => new SupplierResource($supplier),
        ]);
    }

    /**
     * DELETE /api/v1/suppliers/{supplier}
     *
     * Mengarsipkan supplier (soft delete). Pembelian yang sudah memakai supplier ini
     * tetap menampilkan namanya.
     */
    public function destroy(Supplier $supplier): JsonResponse
    {
        $supplier->delete();

        ActivityLogger::log('supplier.archived', "Mengarsipkan supplier {$supplier->name}", $supplier);

        return response()->json([
            'message' => 'Supplier berhasil diarsipkan.',
        ]);
    }

    /**
     * POST /api/v1/suppliers/{supplier}/restore
     *
     * Mengembalikan supplier dari arsip. Route memakai withTrashed() agar supplier arsip ditemukan.
     */
    public function restore(Supplier $supplier): JsonResponse
    {
        if (! $supplier->trashed()) {
            return response()->json([
                'message' => 'Supplier ini tidak sedang diarsipkan.',
            ], 422);
        }

        $supplier->restore();

        ActivityLogger::log('supplier.restored', "Memulihkan supplier {$supplier->name}", $supplier);

        return response()->json([
            'message' => 'Supplier berhasil dipulihkan.',
            'data' => new SupplierResource($supplier),
        ]);
    }
}
