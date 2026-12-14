<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Validasi unggah gambar produk.
 *
 * - Batas 2 MB sama dengan upload_max_filesize bawaan PHP.
 * - Hanya JPG, PNG, dan WebP. SVG ditolak karena dapat berisi skrip (XSS).
 */
class ProductImageRequest extends FormRequest
{
    /** Izin diperiksa oleh middleware route (can:products.manage). */
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    public function messages(): array
    {
        return [
            'image.max' => 'Ukuran gambar maksimal 2 MB.',
            // Muncul jika PHP menolak file sebelum sampai ke validasi, mis. melebihi upload_max_filesize.
            'image.uploaded' => 'Gambar gagal diunggah. Pastikan ukurannya tidak lebih dari 2 MB.',
        ];
    }
}
