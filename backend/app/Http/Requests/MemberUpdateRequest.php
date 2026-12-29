<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * Mengubah role, status aktif, atau password anggota. Field yang tidak dikirim tidak berubah.
 */
class MemberUpdateRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:users.manage).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'role' => ['sometimes', Rule::in(['admin', 'staff'])],
            'is_active' => ['sometimes', 'boolean'],
            'password' => ['nullable', 'confirmed', Password::defaults()],
        ];
    }

    public function messages(): array
    {
        return ['role.in' => 'Pilih role Admin atau Staf.'];
    }
}
