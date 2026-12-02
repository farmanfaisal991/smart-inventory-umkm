<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\User;
use App\Support\CurrentBusiness;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * Pencatat jejak audit aktivitas pengguna.
 *
 * $properties tidak boleh memuat password, token, atau data sensitif lainnya.
 */
class ActivityLogger
{
    public static function log(
        string $action,
        string $description,
        ?Model $subject = null,
        array $properties = [],
        ?Business $business = null,
        ?User $user = null,
    ): ActivityLog {
        $request = request();

        $log = new ActivityLog([
            'user_id' => $user?->id ?? $request->user()?->id,
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'description' => $description,
            'properties' => $properties ?: null,
            'ip_address' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 250, ''),
        ]);

        // Default ke bisnis aktif jika tidak diberikan secara eksplisit.
        $log->business_id = $business?->id ?? app(CurrentBusiness::class)->id();
        $log->save();

        return $log;
    }
}
