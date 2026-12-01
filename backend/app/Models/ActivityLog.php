<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Jejak audit: siapa melakukan apa. properties TIDAK boleh berisi password/token.
 */
#[Fillable([
    'user_id', 'action', 'subject_type', 'subject_id',
    'description', 'properties', 'ip_address', 'user_agent',
])]
class ActivityLog extends Model
{
    const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'properties' => 'array', // JSON di database <-> array di PHP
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

    /** Data yang dikenai aksi (bisa Product, User, PurchaseOrder, dll) */
    public function subject(): MorphTo
    {
        return $this->morphTo();
    }
}
