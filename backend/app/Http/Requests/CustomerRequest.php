<?php

namespace App\Http\Requests;

use App\Rules\PhoneNumber;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Validasi tambah dan ubah pelanggan. Nama boleh sama (mis. dua "Bu Sari"), jadi dibedakan
 * lewat nomor telepon atau alamat. Batas kasbon kosong berarti tanpa batas.
 */
class CustomerRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:customers.manage).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'phone' => ['nullable', 'string', new PhoneNumber],
            'address' => ['nullable', 'string', 'max:500'],
            // Batas atas mengikuti kolom DECIMAL(15,2).
            'credit_limit' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999999.99'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'decimal' => ':Attribute maksimal memiliki 2 angka di belakang koma.',
        ];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nama pelanggan',
            'phone' => 'nomor telepon',
            'address' => 'alamat',
            'credit_limit' => 'batas kasbon',
            'notes' => 'catatan',
        ];
    }
}
