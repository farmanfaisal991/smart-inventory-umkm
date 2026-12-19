<?php

namespace App\Http\Requests;

use App\Enums\SaleStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi parameter daftar penjualan (GET /sales).
 */
class SaleIndexRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:sales.record).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::enum(SaleStatus::class)],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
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
            'status' => 'status penjualan',
            'date_from' => 'tanggal awal',
            'date_to' => 'tanggal akhir',
            'search' => 'kata kunci',
            'per_page' => 'jumlah per halaman',
        ];
    }
}
