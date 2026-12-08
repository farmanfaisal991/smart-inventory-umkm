<?php

namespace App\Http\Requests;

use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi tambah dan ubah kategori.
 *
 * Nama kategori unik di dalam bisnis aktif (tidak peka huruf besar/kecil
 * mengikuti collation database), boleh sama dengan kategori bisnis lain.
 */
class CategoryRequest extends FormRequest
{
    /** Izin diperiksa oleh middleware route (can:categories.manage). */
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('categories', 'name')
                    ->where('business_id', app(CurrentBusiness::class)->id())
                    ->ignore($this->route('category')),
            ],
            'description' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.unique' => 'Kategori dengan nama ini sudah ada.',
        ];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nama kategori',
        ];
    }
}
