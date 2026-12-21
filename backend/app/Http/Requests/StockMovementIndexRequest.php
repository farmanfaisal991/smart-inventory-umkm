<?php

namespace App\Http\Requests;

use App\Enums\MovementType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Filter riwayat stok (GET /stock-movements).
 * product_id dan user_id tidak dicek ke database; id dari toko lain hasilnya kosong.
 */
class StockMovementIndexRequest extends FormRequest
{
    // Izin dicek di route (can:stock.record).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'product_id' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string', 'max:100'],
            'type' => ['nullable', Rule::enum(MovementType::class)],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'user_id' => ['nullable', 'integer', 'min:1'],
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
            'product_id' => 'produk',
            'search' => 'kata kunci',
            'type' => 'jenis transaksi',
            'date_from' => 'tanggal awal',
            'date_to' => 'tanggal akhir',
            'user_id' => 'pengguna',
            'per_page' => 'jumlah per halaman',
        ];
    }
}
