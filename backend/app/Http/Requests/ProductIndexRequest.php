<?php

namespace App\Http\Requests;

use App\Enums\StockStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi parameter daftar produk (GET /products).
 *
 * Nilai sort dibatasi ke daftar kolom yang diizinkan karena dipakai langsung
 * sebagai nama kolom ORDER BY.
 */
class ProductIndexRequest extends FormRequest
{
    /** Izin diperiksa oleh middleware route (can:products.view). */
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'sku' => ['nullable', 'string', 'max:50'],
            'category_id' => ['nullable', 'integer', 'min:1'],
            'status' => ['nullable', Rule::in(['active', 'inactive', 'archived'])],
            'stock_status' => ['nullable', Rule::enum(StockStatus::class)],
            'sort' => ['nullable', Rule::in($this->sortOptions())],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function attributes(): array
    {
        return [
            'search' => 'kata kunci',
            'sku' => 'SKU',
            'category_id' => 'kategori',
            'status' => 'status produk',
            'stock_status' => 'status stok',
            'sort' => 'urutan',
            'per_page' => 'jumlah per halaman',
        ];
    }

    /**
     * Pilihan sort: "kolom" (naik) atau "-kolom" (turun).
     * purchase_price hanya untuk role yang boleh melihat harga beli,
     * karena urutannya saja sudah membocorkan perbandingan harga.
     */
    private function sortOptions(): array
    {
        $columns = ['name', 'sku', 'current_stock', 'selling_price', 'created_at'];

        if ($this->user()->can('products.view_cost')) {
            $columns[] = 'purchase_price';
        }

        return [...$columns, ...array_map(fn (string $column) => "-{$column}", $columns)];
    }
}
