<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * Menambah anggota toko dengan akun baru. Belum ada layanan email, sehingga pemilik
 * menentukan password awal lalu memberitahukannya langsung kepada anggota.
 */
class MemberStoreRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:users.manage).
    public function authorize(): bool
    {
        return true;
    }

    // Email disimpan huruf kecil, sama seperti registrasi dan login.
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower(trim($this->input('email')))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::defaults()],
            'role' => ['required', Rule::in(['admin', 'staff'])],
        ];
    }

    public function messages(): array
    {
        return [
            'email.unique' => 'Email ini sudah dipakai akun lain.',
            'role.in' => 'Pilih role Admin atau Staf.',
        ];
    }

    public function attributes(): array
    {
        return ['name' => 'nama', 'role' => 'role'];
    }
}
