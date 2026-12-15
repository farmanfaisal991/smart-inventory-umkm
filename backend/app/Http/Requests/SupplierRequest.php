<?php

namespace App\Http\Requests;

use App\Rules\PhoneNumber;
use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Validasi tambah dan ubah supplier.
 *
 * Nama supplier unik di dalam bisnis aktif, termasuk supplier yang diarsipkan
 * (tidak peka huruf besar/kecil mengikuti collation database); boleh sama dengan
 * supplier bisnis lain.
 */
class SupplierRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:suppliers.manage)
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower($this->input('email'))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('suppliers', 'name')
                    ->where('business_id', app(CurrentBusiness::class)->id())
                    ->ignore($this->route('supplier')),
            ],
            'contact_name' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', new PhoneNumber],
            'email' => ['nullable', 'string', 'email', 'max:150'],
            'address' => ['nullable', 'string', 'max:500'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.unique' => 'Nama supplier sudah dipakai (termasuk supplier yang diarsipkan).',
        ];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nama supplier',
            'contact_name' => 'nama kontak',
            'phone' => 'nomor telepon',
            'email' => 'email',
            'address' => 'alamat',
            'notes' => 'catatan',
        ];
    }
}
