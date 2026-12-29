<?php

namespace App\Exceptions;

/**
 * Perubahan anggota toko ditolak oleh aturan bisnis.
 */
class MemberException extends BusinessRuleException
{
    public static function ownerLocked(): self
    {
        return new self('Role dan status pemilik toko tidak dapat diubah.');
    }

    // Akun yang juga terdaftar di toko lain hanya boleh mengganti password-nya sendiri.
    public static function sharedAccount(): self
    {
        return new self('Password akun ini tidak dapat diganti dari sini karena akun juga terdaftar di toko lain.');
    }
}
