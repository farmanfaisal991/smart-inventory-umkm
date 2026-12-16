<?php

namespace App\Http\Requests;

use App\Enums\PurchaseStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi parameter daftar pembelian (GET /purchase-orders).
 */
class PurchaseOrderIndexRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:purchases.manage).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::enum(PurchaseStatus::class)],
            'supplier_id' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function attributes(): array
    {
        return [
            'status' => 'status pembelian',
            'search' => 'kata kunci',
            'per_page' => 'jumlah per halaman',
        ];
    }
}
