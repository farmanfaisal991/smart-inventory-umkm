<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductImageRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

/**
 * Gambar produk milik bisnis aktif.
 *
 * File disimpan di disk "public" (storage/app/public/products/{business_id}) dengan nama acak,
 * lalu diakses lewat alamat /storage setelah `php artisan storage:link`.
 * Produk bisnis lain dan produk yang diarsipkan menghasilkan 404 melalui route model binding.
 */
class ProductImageController extends Controller
{
    /**
     * POST /api/v1/products/{product}/image (multipart/form-data, field "image")
     *
     * Gambar lama baru dihapus setelah gambar baru tersimpan, sehingga produk tidak
     * kehilangan gambar jika penyimpanan gagal.
     */
    public function store(ProductImageRequest $request, Product $product): JsonResponse
    {
        $oldPath = $product->image_path;

        $path = $request->file('image')->store("products/{$product->business_id}", 'public');
        abort_if($path === false, 500, 'Gambar gagal disimpan. Silakan coba lagi.');

        $product->image_path = $path;
        $product->save();

        if ($oldPath) {
            Storage::disk('public')->delete($oldPath);
        }

        ActivityLogger::log('product.image_updated', "Memperbarui gambar produk {$product->name}", $product);

        return response()->json([
            'message' => 'Gambar produk berhasil disimpan.',
            'data' => new ProductResource($product->load('category')),
        ]);
    }

    /**
     * DELETE /api/v1/products/{product}/image
     */
    public function destroy(Product $product): JsonResponse
    {
        if (! $product->image_path) {
            return response()->json([
                'message' => 'Produk ini belum memiliki gambar.',
            ], 422);
        }

        Storage::disk('public')->delete($product->image_path);

        $product->image_path = null;
        $product->save();

        ActivityLogger::log('product.image_deleted', "Menghapus gambar produk {$product->name}", $product);

        return response()->json([
            'message' => 'Gambar produk berhasil dihapus.',
            'data' => new ProductResource($product->load('category')),
        ]);
    }
}
