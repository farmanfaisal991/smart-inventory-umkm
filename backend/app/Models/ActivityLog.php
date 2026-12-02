<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Jejak audit aktivitas pengguna. Kolom properties tidak boleh memuat kredensial atau token.
 */
#[Fillable([
    'user_id', 'action', 'subject_type', 'subject_id',
    'description', 'properties', 'ip_address', 'user_agent',
])]
class ActivityLog extends Model
{
    use BelongsToBusiness;

    const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'properties' => 'array', // JSON di database <-> array di PHP
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Entitas yang dikenai aksi. */
    public function subject(): MorphTo
    {
        return $this->morphTo();
    }
}
