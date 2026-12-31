<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MovementType;
use App\Enums\StockStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ProductIndexRequest;
use App\Http\Requests\ProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\ActivityLogger;
use App\Services\StockService;
use App\Support\CurrentBusiness;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Produk milik bisnis aktif.
 *
 * Query otomatis dibatasi ke bisnis aktif (BelongsToBusiness). Produk bisnis lain
 * dan produk yang diarsipkan menghasilkan 404 melalui route model binding,
 * kecuali route pemulihan yang memakai withTrashed().
 */
class ProductController extends Controller
{
    /**
     * GET /api/v1/products
     *
     * Filter: search (nama/SKU), sku (sama persis, untuk scan barcode), category_id,
     * status (active|inactive|archived), stock_status (available|low|out).
     * Urutan: sort=kolom atau sort=-kolom (menurun).
     */
    public function index(ProductIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->safe();
        $query = Product::query()->with('category');

        if ($filters->filled('search')) {
            $query->search($filters->input('search'));
        }

        if ($filters->filled('sku')) {
            $query->where('sku', Str::upper(trim($filters->input('sku'))));
        }

        if ($filters->filled('category_id')) {
            $query->where('category_id', $filters->integer('category_id'));
        }

        if ($filters->filled('status')) {
            match ($filters->input('status')) {
                'active' => $query->where('is_active', true),
                'inactive' => $query->where('is_active', false),
                'archived' => $query->onlyTrashed(),
            };
        }

        if ($filters->filled('stock_status')) {
            $query->whereStockStatus($filters->enum('stock_status', StockStatus::class));
        }

        $sort = $filters->input('sort') ?? 'name';

        $products = $query
            ->orderBy(ltrim($sort, '-'), str_starts_with($sort, '-') ? 'desc' : 'asc')
            ->orderBy('id') // penentu urutan untuk nilai yang sama agar isi tiap halaman stabil
            ->paginate($filters->integer('per_page', 15))
            ->withQueryString();

        return ProductResource::collection($products);
    }

    /**
     * POST /api/v1/products
     *
     * Produk dan stok awalnya disimpan dalam satu transaksi:
     * jika pencatatan stok gagal, produk juga batal dibuat.
     */
    public function store(ProductRequest $request, StockService $stockService): JsonResponse
    {
        $data = $this->productData($request);
        $initialStock = $request->safe()->input('initial_stock');

        try {
            $product = DB::transaction(function () use ($data, $initialStock, $stockService) {
                $product = Product::create($data);

                if ($initialStock > 0) {
                    $stockService->record($product, MovementType::Initial, $initialStock);
                }

                return $product;
            });
        } catch (UniqueConstraintViolationException) {
            // SKU yang sama tersimpan oleh request lain setelah validasi request ini lolos.
            throw ValidationException::withMessages(['sku' => ProductRequest::SKU_TAKEN_MESSAGE]);
        }

        ActivityLogger::log('product.created', "Menambahkan produk {$product->name}", $product);

        return response()->json([
            'message' => 'Produk berhasil ditambahkan.',
            'data' => new ProductResource($product->refresh()->load('category')),
        ], 201);
    }

    /**
     * GET /api/v1/products/{product}
     */
    public function show(Product $product): ProductResource
    {
        return new ProductResource($product->load('category'));
    }

    /**
     * PUT /api/v1/products/{product}
     *
     * Stok tidak dapat diubah di sini: current_stock tidak ada di rules dan tidak fillable.
     * Perubahan stok hanya melalui transaksi stok yang tercatat.
     */
    public function update(ProductRequest $request, Product $product): JsonResponse
    {
        $original = $product->getOriginal();

        try {
            $product->update($this->productData($request));
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['sku' => ProductRequest::SKU_TAKEN_MESSAGE]);
        }

        $changed = array_keys(Arr::except($product->getChanges(), 'updated_at'));

        if ($changed !== []) {
            ActivityLogger::log('product.updated', "Mengubah produk {$product->name}", $product, [
                'before' => Arr::only($original, $changed),
                'after' => $product->only($changed),
            ]);
        }

        return response()->json([
            'message' => 'Produk berhasil diperbarui.',
            'data' => new ProductResource($product->load('category')),
        ]);
    }

    /**
     * DELETE /api/v1/products/{product}
     *
     * Mengarsipkan produk (soft delete); riwayat stok tetap utuh. Produk yang masih
     * memiliki stok ditolak agar nilai persediaan tidak hilang tanpa pencatatan.
     */
    public function destroy(Product $product): JsonResponse
    {
        return DB::transaction(function () use ($product) {
            // Kunci baris agar stok tidak berubah di antara pengecekan dan pengarsipan.
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);

            if ((float) $locked->current_stock > 0) {
                return response()->json([
                    'message' => "Produk masih memiliki stok {$locked->formattedStock()}. "
                        .'Kosongkan stok melalui stok keluar atau stock opname sebelum mengarsipkan.',
                ], 422);
            }

            $locked->delete();

            ActivityLogger::log('product.archived', "Mengarsipkan produk {$locked->name}", $locked);

            return response()->json([
                'message' => 'Produk berhasil diarsipkan.',
            ]);
        });
    }

    /**
     * POST /api/v1/products/{product}/restore
     *
     * Mengembalikan produk dari arsip. Route memakai withTrashed() agar produk arsip ditemukan.
     */
    public function restore(Product $product): JsonResponse
    {
        if (! $product->trashed()) {
            return response()->json([
                'message' => 'Produk ini tidak sedang diarsipkan.',
            ], 422);
        }

        $product->restore();

        ActivityLogger::log('product.restored', "Memulihkan produk {$product->name}", $product);

        return response()->json([
            'message' => 'Produk berhasil dipulihkan.',
            'data' => new ProductResource($product->load('category')),
        ]);
    }

    /**
     * Data produk dari form. Stok minimum yang kosong memakai pengaturan default bisnis.
     */
    private function productData(ProductRequest $request): array
    {
        $data = $request->safe()->except('initial_stock');
        $data['minimum_stock'] ??= app(CurrentBusiness::class)->business()->default_minimum_stock;

        return $data;
    }
}
