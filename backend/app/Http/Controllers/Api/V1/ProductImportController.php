<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductImportRequest;
use App\Services\ActivityLogger;
use App\Services\ProductImportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\HeaderUtils;

class ProductImportController extends Controller
{
    /**
     * GET /api/v1/products/import/template
     *
     * Template Excel berisi judul kolom dan dua baris contoh.
     */
    public function template(ProductImportService $importer): Response
    {
        return response($importer->templateFile(), 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => HeaderUtils::makeDisposition(
                HeaderUtils::DISPOSITION_ATTACHMENT,
                'template-impor-produk.xlsx',
            ),
        ]);
    }

    /**
     * POST /api/v1/products/import
     *
     * File .xlsx atau .csv; format dan aturan per baris ada di ProductImportService. Error per
     * baris dikirim sebagai daftar di errors.file, mis. "Baris 4: Nama produk wajib diisi."
     */
    public function store(ProductImportRequest $request, ProductImportService $importer): JsonResponse
    {
        $result = $importer->import($request->file('file'));

        ActivityLogger::log('product.imported', "Mengimpor {$result['imported']} produk", properties: $result);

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
