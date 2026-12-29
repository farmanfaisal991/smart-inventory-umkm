<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ReportRequest;
use App\Services\ActivityLogger;
use App\Services\ReportService;
use App\Support\CurrentBusiness;
use App\Support\ReportDefinition;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\HeaderUtils;

/**
 * Laporan bisnis aktif: tampilan berhalaman dan ekspor CSV dari definisi yang sama
 * (lihat ReportService), sehingga isi file selalu sama dengan tabel di layar.
 */
class ReportController extends Controller
{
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
     * CSV untuk Excel berbahasa Indonesia: UTF-8 dengan BOM, pemisah titik koma,
     * dan koma sebagai pemisah desimal. Semua baris sesuai filter, tanpa pagination.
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
        $csv = $this->buildCsv($definition);

        ActivityLogger::log('report.exported', "Mengekspor {$definition->title}", properties: $filters);

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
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

    // php://temp disimpan di memori dan pindah ke file sementara jika lebih dari 2 MB.
    private function buildCsv(ReportDefinition $definition): string
    {
        $output = fopen('php://temp', 'r+');
        fwrite($output, "\xEF\xBB\xBF");
        fputcsv($output, array_column($definition->columns, 'label'), ';', '"', '');

        foreach ($definition->query->lazy(500) as $record) {
            $row = $definition->row($record);

            fputcsv($output, array_map(
                fn (array $column) => $this->csvValue($row[$column['key']] ?? '', $column['type']),
                $definition->columns,
            ), ';', '"', '');
        }

        rewind($output);
        $csv = stream_get_contents($output);
        fclose($output);

        return $csv;
    }

    private function csvValue(mixed $value, string $type): string
    {
        $text = (string) $value;

        if (in_array($type, ['quantity', 'signed', 'money'], true)) {
            return str_replace('.', ',', $text);
        }

        // Teks yang diawali =, +, -, @, tab, atau CR dibaca Excel sebagai rumus (CSV injection);
        // tanda petik di depan membuatnya tetap tampil sebagai teks biasa.
        return preg_match('/^[=+\-@\t\r]/', $text) === 1 ? "'".$text : $text;
    }

    /** Mis. laporan-stock-in-2026-12-01-sd-2026-12-29.csv */
    private function filename(string $type, array $filters): string
    {
        if (isset($filters['date_from'])) {
            return "laporan-{$type}-{$filters['date_from']}-sd-{$filters['date_to']}.csv";
        }

        $today = now(app(CurrentBusiness::class)->business()->timezone)->toDateString();

        return "laporan-{$type}-{$today}.csv";
    }
}
