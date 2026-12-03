<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

/**
 * Validasi input registrasi tenant baru.
 */
class RegisterRequest extends FormRequest
{
    /** Endpoint publik. */
    public function authorize(): bool
    {
        return true;
    }

    /** Normalisasi email agar pengecekan unik tidak peka huruf besar/kecil. */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => Str::lower(trim((string) $this->input('email'))),
        ]);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::defaults()],
            'business_name' => ['required', 'string', 'max:150'],
            'business_phone' => ['nullable', 'string', 'regex:/^[0-9+\-\s()]{8,20}$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'business_phone.regex' => 'Nomor telepon hanya boleh berisi angka, spasi, +, -, dan tanda kurung (8–20 karakter).',
        ];
    }
}
