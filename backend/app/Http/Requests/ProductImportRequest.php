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
            // txt: sebagian aplikasi menyimpan CSV dengan tipe teks biasa.
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:2048'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.mimes' => 'File harus berformat CSV (.csv).',
        ];
    }

    public function attributes(): array
    {
        return [
            'file' => 'file',
        ];
    }
}
