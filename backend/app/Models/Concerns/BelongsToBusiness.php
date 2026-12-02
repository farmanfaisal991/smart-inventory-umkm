<?php

namespace App\Models\Concerns;

use App\Models\Business;
use App\Support\CurrentBusiness;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Isolasi data tenant untuk model yang memiliki kolom business_id.
 *
 * - Global scope "business": membatasi query ke bisnis aktif (CurrentBusiness).
 * - Event creating: business_id selalu ditetapkan dari bisnis aktif; nilai dari input diabaikan.
 * - Fail closed: request HTTP tanpa bisnis aktif tidak mengembalikan data apa pun.
 *   Proses console (seeder, artisan, queue) tidak dibatasi.
 */
trait BelongsToBusiness
{
    public static function bootBelongsToBusiness(): void
    {
        static::addGlobalScope('business', function (Builder $query) {
            $current = app(CurrentBusiness::class);

            if ($current->has()) {
                $query->where($query->qualifyColumn('business_id'), $current->id());
            } elseif (! app()->runningInConsole()) {
                $query->whereRaw('1 = 0');
            }
        });

        static::creating(function (Model $model) {
            $current = app(CurrentBusiness::class);

            if ($current->has()) {
                $model->business_id = $current->id();
            }
        });
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }
}
