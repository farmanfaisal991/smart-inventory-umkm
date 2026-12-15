<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi parameter daftar supplier (GET /suppliers).
 */
class SupplierIndexRequest extends FormRequest
{
    /** Izin diperiksa oleh middleware route (can:suppliers.manage). */
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['archived'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function attributes(): array
    {
        return [
            'search' => 'kata kunci',
            'status' => 'status supplier',
            'per_page' => 'jumlah per halaman',
        ];
    }
}
