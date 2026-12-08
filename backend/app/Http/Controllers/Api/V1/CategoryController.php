<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\CategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Services\ActivityLogger;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Kategori produk milik bisnis aktif.
 *
 * Query otomatis dibatasi ke bisnis aktif (BelongsToBusiness), sehingga
 * kategori milik bisnis lain menghasilkan 404 melalui route model binding.
 */
class CategoryController extends Controller
{
    /**
     * GET /api/v1/categories
     *
     * Tanpa pagination: jumlah kategori per bisnis kecil dan daftar lengkapnya
     * dipakai sebagai pilihan pada form produk.
     */
    public function index(): AnonymousResourceCollection
    {
        $categories = Category::query()
            ->withCount('products')
            ->orderBy('name')
            ->get();

        return CategoryResource::collection($categories);
    }

    /**
     * POST /api/v1/categories
     */
    public function store(CategoryRequest $request): JsonResponse
    {
        $category = Category::create($request->validated());

        ActivityLogger::log('category.created', "Menambahkan kategori {$category->name}", $category);

        return response()->json([
            'message' => 'Kategori berhasil ditambahkan.',
            'data' => new CategoryResource($category->loadCount('products')),
        ], 201);
    }

    /**
     * GET /api/v1/categories/{category}
     */
    public function show(Category $category): CategoryResource
    {
        return new CategoryResource($category->loadCount('products'));
    }

    /**
     * PUT /api/v1/categories/{category}
     */
    public function update(CategoryRequest $request, Category $category): JsonResponse
    {
        $before = $category->only(['name', 'description']);

        $category->update($request->validated());

        ActivityLogger::log('category.updated', "Mengubah kategori {$category->name}", $category, [
            'before' => $before,
            'after' => $category->only(['name', 'description']),
        ]);

        return response()->json([
            'message' => 'Kategori berhasil diperbarui.',
            'data' => new CategoryResource($category->loadCount('products')),
        ]);
    }

    /**
     * DELETE /api/v1/categories/{category}
     *
     * Ditolak selama kategori masih dipakai produk, termasuk produk yang diarsipkan.
     */
    public function destroy(Category $category): JsonResponse
    {
        $inUse = $this->rejectIfInUse($category);

        if ($inUse) {
            return $inUse;
        }

        try {
            $category->delete();
        } catch (QueryException $exception) {
            // Produk ditambahkan ke kategori ini bersamaan dengan proses hapus (FK RESTRICT, kode 1451).
            $isForeignKeyViolation = ($exception->errorInfo[1] ?? null) === 1451;
            $inUse = $isForeignKeyViolation ? $this->rejectIfInUse($category) : null;

            if ($inUse) {
                return $inUse;
            }

            throw $exception;
        }

        ActivityLogger::log('category.deleted', "Menghapus kategori {$category->name}", $category);

        return response()->json([
            'message' => 'Kategori berhasil dihapus.',
        ]);
    }

    private function rejectIfInUse(Category $category): ?JsonResponse
    {
        $total = $category->products()->withTrashed()->count();

        if ($total === 0) {
            return null;
        }

        $archived = $category->products()->onlyTrashed()->count();
        $archivedNote = $archived > 0 ? " ({$archived} di antaranya diarsipkan)" : '';

        return response()->json([
            'message' => "Kategori masih dipakai oleh {$total} produk{$archivedNote}. "
                .'Pindahkan produk ke kategori lain terlebih dahulu.',
        ], 422);
    }
}
