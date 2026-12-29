<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Nomor telepon: 8–20 karakter berisi angka, spasi, +, -, atau tanda kurung.
 * Dipakai oleh registrasi, supplier, dan pengaturan toko.
 */
class PhoneNumber implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || preg_match('/^[0-9+\-\s()]{8,20}$/', $value) !== 1) {
            $fail('Nomor telepon hanya boleh berisi angka, spasi, +, -, dan tanda kurung (8–20 karakter).');
        }
    }
}
