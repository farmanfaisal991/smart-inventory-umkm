<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductImportRequest;
use App\Services\ActivityLogger;
use App\Services\ProductImportService;
use Illuminate\Http\JsonResponse;

class ProductImportController extends Controller
{
    /**
     * POST /api/v1/products/import
     *
     * Format file dan aturan per baris ada di ProductImportService. Error per baris dikirim
     * sebagai daftar di errors.file, mis. "Baris 4: Nama produk wajib diisi."
     */
    public function __invoke(ProductImportRequest $request, ProductImportService $importer): JsonResponse
    {
        $result = $importer->import($request->file('file'));

        ActivityLogger::log('product.imported', "Mengimpor {$result['imported']} produk dari CSV", properties: $result);

        $message = "{$result['imported']} produk berhasil diimpor.";

        if ($result['categories_created'] !== []) {
            $message .= ' Kategori baru: '.implode(', ', $result['categories_created']).'.';
        }

        return response()->json([
            'message' => $message,
            'data' => $result,
        ], 201);
    }
}
