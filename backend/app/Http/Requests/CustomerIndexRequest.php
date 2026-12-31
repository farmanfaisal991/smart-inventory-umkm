<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi parameter daftar pelanggan (GET /customers).
 * status=archived: pelanggan yang diarsipkan; balance=outstanding: hanya yang punya sisa kasbon.
 */
class CustomerIndexRequest extends FormRequest
{
    /** Izin diperiksa oleh middleware route (can:customers.view). */
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['archived'])],
            'balance' => ['nullable', Rule::in(['outstanding'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function attributes(): array
    {
        return [
            'search' => 'kata kunci',
            'status' => 'status pelanggan',
            'balance' => 'filter kasbon',
            'per_page' => 'jumlah per halaman',
        ];
    }
}
