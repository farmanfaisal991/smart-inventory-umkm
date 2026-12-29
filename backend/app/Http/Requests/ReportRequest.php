<?php

namespace App\Http\Requests;

use App\Enums\MovementType;
use App\Enums\StockStatus;
use App\Services\ReportService;
use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Filter laporan. Laporan bertanggal tanpa periode memakai awal bulan ini sampai hari ini
 * menurut zona waktu toko.
 */
class ReportRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:reports.view) dan ReportController.
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => [
                'nullable',
                'date_format:Y-m-d',
                ...($this->filled('date_from') ? ['after_or_equal:date_from'] : []),
            ],
            'search' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer', 'min:1'],
            'stock_status' => ['nullable', Rule::enum(StockStatus::class)],
            'type' => ['nullable', Rule::enum(MovementType::class)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'date_to.after_or_equal' => 'Tanggal akhir tidak boleh sebelum tanggal awal.',
        ];
    }

    public function attributes(): array
    {
        return [
            'date_from' => 'tanggal awal',
            'date_to' => 'tanggal akhir',
            'search' => 'kata kunci',
            'category_id' => 'kategori',
            'stock_status' => 'status stok',
            'type' => 'jenis pergerakan',
            'per_page' => 'jumlah per halaman',
        ];
    }

    /** Filter yang sudah divalidasi, dengan periode bawaan untuk laporan bertanggal. */
    public function filters(string $type): array
    {
        $filters = array_filter(
            $this->safe()->only(['date_from', 'date_to', 'search', 'category_id', 'stock_status', 'type']),
            fn ($value) => $value !== null && $value !== '',
        );

        if (isset($filters['category_id'])) {
            $filters['category_id'] = (int) $filters['category_id'];
        }

        if (! in_array($type, ReportService::DATED_TYPES, true)) {
            unset($filters['date_from'], $filters['date_to']);

            return $filters;
        }

        $today = now(app(CurrentBusiness::class)->business()->timezone);

        return [
            ...$filters,
            'date_from' => $filters['date_from'] ?? $today->copy()->startOfMonth()->toDateString(),
            'date_to' => $filters['date_to'] ?? $today->toDateString(),
        ];
    }
}
