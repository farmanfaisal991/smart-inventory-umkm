<?php

namespace App\Support;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\BusinessUser;
use LogicException;

/**
 * Konteks tenant untuk request yang sedang berjalan.
 *
 * Ditetapkan oleh EnsureActiveBusiness dan dikosongkan setelah request selesai.
 * Menjadi satu-satunya sumber business_id untuk scope data dan otorisasi.
 */
class CurrentBusiness
{
    private ?Business $business = null;

    private ?BusinessUser $membership = null;

    public function set(Business $business, BusinessUser $membership): void
    {
        $this->business = $business;
        $this->membership = $membership;
    }

    public function clear(): void
    {
        $this->business = null;
        $this->membership = null;
    }

    public function has(): bool
    {
        return $this->business !== null;
    }

    public function id(): ?int
    {
        return $this->business?->id;
    }

    public function business(): Business
    {
        return $this->business ?? throw new LogicException('Bisnis aktif belum ditentukan untuk request ini.');
    }

    public function role(): ?BusinessRole
    {
        return $this->membership?->role;
    }

    /** Izin untuk role saat ini (config/permissions.php). */
    public function permissions(): array
    {
        $role = $this->role();

        return $role ? config('permissions.roles.'.$role->value, []) : [];
    }

    public function can(string $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }
}
