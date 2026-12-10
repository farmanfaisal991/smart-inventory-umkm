<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\StockStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ProductIndexRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Produk milik bisnis aktif.
 *
 * Query otomatis dibatasi ke bisnis aktif (BelongsToBusiness). Produk bisnis lain
 * dan produk yang diarsipkan menghasilkan 404 melalui route model binding.
 */
class ProductController extends Controller
{
    /**
     * GET /api/v1/products
     *
     * Filter: search (nama/SKU), category_id, status (active|inactive),
     * stock_status (available|low|out). Urutan: sort=kolom atau sort=-kolom (menurun).
     */
    public function index(ProductIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->safe();
        $query = Product::query()->with('category');

        if ($filters->filled('search')) {
            $query->search($filters->input('search'));
        }

        if ($filters->filled('category_id')) {
            $query->where('category_id', $filters->integer('category_id'));
        }

        if ($filters->filled('status')) {
            $query->where('is_active', $filters->input('status') === 'active');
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
     * GET /api/v1/products/{product}
     */
    public function show(Product $product): ProductResource
    {
        return new ProductResource($product->load('category'));
    }
}