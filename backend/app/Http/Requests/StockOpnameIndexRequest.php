<?php

namespace App\Http\Requests;

use App\Enums\OpnameStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StockOpnameIndexRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:opname.manage).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::enum(OpnameStatus::class)],
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function attributes(): array
    {
        return [
            'status' => 'status opname',
            'search' => 'kata kunci',
            'per_page' => 'jumlah per halaman',
        ];
    }
}
