<?php

namespace App\Models;

use App\Enums\BusinessRole;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;

/**
 * Model untuk tabel penghubung business_user (keanggotaan + role).
 * Dipakai lewat ->using(BusinessUser::class) pada relasi users <-> businesses,
 * sehingga $user->businesses->first()->pivot->role langsung berupa enum BusinessRole.
 */
class BusinessUser extends Pivot
{
    protected $table = 'business_user';

    /** Tabel ini punya kolom id auto increment sendiri */
    public $incrementing = true;

    protected function casts(): array
    {
        return [
            'role' => BusinessRole::class,
            'is_active' => 'boolean',
            'joined_at' => 'datetime',
        ];
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function inviter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by');
    }
}
