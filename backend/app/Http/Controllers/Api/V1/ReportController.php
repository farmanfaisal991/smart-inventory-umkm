<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ReportRequest;
use App\Services\ActivityLogger;
use App\Services\ReportService;
use App\Support\CurrentBusiness;
use App\Support\ReportDefinition;
use App\Support\XlsxWriter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\HeaderUtils;

/**
 * Laporan bisnis aktif: tampilan berhalaman dan ekspor Excel dari definisi yang sama
 * (lihat ReportService), sehingga isi file selalu sama dengan tabel di layar.
 */
class ReportController extends Controller
{
    // Jenis kolom laporan => jenis kolom XlsxWriter.
    private const EXCEL_TYPES = [
        'money' => 'money',
        'number' => 'number',
        'quantity' => 'number',
        'signed' => 'number',
        'date' => 'date',
    ];

    /**
     * GET /api/v1/reports/{type}
     *
     * Respons: data (baris halaman ini), meta (pagination), title, columns, summary, filters.
     */
    public function show(ReportRequest $request, string $type, ReportService $reports): JsonResponse
    {
        $this->authorizeType($type);

        $filters = $request->filters($type);
        $definition = $reports->definition($type, $filters, $request->user());
        $page = $definition->query->paginate($request->integer('per_page', 25));

        return response()->json([
            'data' => collect($page->items())->map(fn ($record) => $definition->row($record))->values(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
                'from' => $page->firstItem(),
                'to' => $page->lastItem(),
            ],
            'title' => $definition->title,
            'columns' => $definition->columns,
            'summary' => $definition->summary(),
            // Objek agar tetap {} saat tidak ada filter (array kosong menjadi [] di JSON).
            'filters' => (object) $filters,
        ]);
    }

    /**
     * GET /api/v1/reports/{type}/export
     *
     * File Excel (.xlsx) berisi semua baris sesuai filter, tanpa pagination. Dipilih xlsx, bukan
     * CSV, karena CSV terbaca satu kolom jika pemisah daftar di Windows berbeda (koma/titik koma).
     *
     * Isi file dibuat sebelum respons dikembalikan. Konteks toko aktif dikosongkan middleware
     * setelah controller selesai, sehingga query yang baru berjalan saat respons dikirim
     * (seperti pada streamDownload) tidak lagi ter-scope dan hasilnya kosong.
     */
    public function export(ReportRequest $request, string $type, ReportService $reports): Response
    {
        $this->authorizeType($type);

        $filters = $request->filters($type);
        $definition = $reports->definition($type, $filters, $request->user());
        $file = $this->buildExcel($definition);

        ActivityLogger::log('report.exported', "Mengekspor {$definition->title}", properties: $filters);

        return response($file, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => HeaderUtils::makeDisposition(
                HeaderUtils::DISPOSITION_ATTACHMENT,
                $this->filename($type, $filters),
            ),
        ]);
    }

    // Laporan pembelian memuat nilai uang pembelian; admin tidak memiliki izin ini.
    private function authorizeType(string $type): void
    {
        if ($type === 'purchases') {
            Gate::authorize('reports.purchases');
        }
    }

    private function buildExcel(ReportDefinition $definition): string
    {
        $columns = array_map(fn (array $column) => [
            'label' => $column['label'],
            'type' => self::EXCEL_TYPES[$column['type']] ?? 'text',
        ], $definition->columns);

        $rows = (function () use ($definition) {
            foreach ($definition->query->lazy(500) as $record) {
                $row = $definition->row($record);

                yield array_map(fn (array $column) => $row[$column['key']] ?? null, $definition->columns);
            }
        })();

        return XlsxWriter::build($definition->title, $columns, $rows);
    }

    /** Mis. laporan-stock-in-2026-12-01-sd-2026-12-29.xlsx */
    private function filename(string $type, array $filters): string
    {
        if (isset($filters['date_from'])) {
            return "laporan-{$type}-{$filters['date_from']}-sd-{$filters['date_to']}.xlsx";
        }

        $today = now(app(CurrentBusiness::class)->business()->timezone)->toDateString();

        return "laporan-{$type}-{$today}.xlsx";
    }
}
