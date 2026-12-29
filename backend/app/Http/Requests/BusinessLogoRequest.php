<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Logo toko: aturan sama dengan gambar produk (JPG, PNG, WebP, maks. 2 MB; SVG ditolak).
 */
class BusinessLogoRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:business.manage).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'logo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    public function messages(): array
    {
        return [
            'logo.max' => 'Ukuran logo maksimal 2 MB.',
            'logo.uploaded' => 'Logo gagal diunggah. Pastikan ukurannya tidak lebih dari 2 MB.',
        ];
    }
}
