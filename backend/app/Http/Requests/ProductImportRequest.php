<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * File untuk impor produk. Isi file diperiksa per baris oleh ProductImportService.
 */
class ProductImportRequest extends FormRequest
{
    /** Izin diperiksa oleh middleware route (can:products.manage). */
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // Dicek dari ekstensi karena tipe file .xlsx sering terbaca sebagai zip biasa;
            // isi file tetap diperiksa saat dibaca (ProductImportService). txt: CSV dari sebagian aplikasi.
            'file' => ['required', 'file', 'extensions:xlsx,csv,txt', 'max:2048'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.extensions' => 'File harus berformat Excel (.xlsx) atau CSV (.csv).',
        ];
    }

    public function attributes(): array
    {
        return [
            'file' => 'file',
        ];
    }
}
