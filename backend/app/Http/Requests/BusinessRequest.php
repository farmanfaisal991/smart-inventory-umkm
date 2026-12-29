<?php

namespace App\Http\Requests;

use App\Rules\PhoneNumber;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BusinessRequest extends FormRequest
{
    // Zona waktu Indonesia; menentukan "hari ini" untuk transaksi, Beranda, dan laporan.
    public const TIMEZONES = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];

    // Izin diperiksa oleh middleware route (can:business.manage).
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower(trim($this->input('email')))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'phone' => ['nullable', 'string', new PhoneNumber],
            'email' => ['nullable', 'string', 'email', 'max:150'],
            'address' => ['nullable', 'string', 'max:500'],
            'timezone' => ['required', Rule::in(self::TIMEZONES)],
            'default_minimum_stock' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
        ];
    }

    public function messages(): array
    {
        return ['timezone.in' => 'Pilih zona waktu WIB, WITA, atau WIT.'];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nama toko',
            'phone' => 'telepon',
            'address' => 'alamat',
            'timezone' => 'zona waktu',
            'default_minimum_stock' => 'stok minimum bawaan',
        ];
    }
}
