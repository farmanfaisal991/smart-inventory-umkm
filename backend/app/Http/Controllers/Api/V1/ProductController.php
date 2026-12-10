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
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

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
     * POST /api/v1/products
     *
     * Produk dan stok awalnya disimpan dalam satu transaksi:
     * jika pencatatan stok gagal, produk juga batal dibuat.
     */
    public function store(ProductRequest $request, StockService $stockService): JsonResponse
    {
        $data = $request->safe()->except('initial_stock');
        $data['minimum_stock'] ??= app(CurrentBusiness::class)->business()->default_minimum_stock;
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
}