<?php

namespace App\Enums;

/* Role penggunaan di dalam satu baris (disimpan di business_user.role) */

enum BusinessRole: string
{
    case Owner = 'owner';
    case Admin = 'admin';
    case Staff = 'staff';

    /** Nama yang ditampilkan ke pengguna */
    public function label(): string
    {
        return match ($this) {
            self::Owner => 'Pemilik',
            self::Admin => 'Admin',
            self::Staff => 'Staf',
        };
    }
}
