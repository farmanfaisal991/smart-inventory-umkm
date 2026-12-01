<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Satu UMKM (tenant). Hampir semua data lain terhubung ke sini lewat business_id.
 * owner_id dan is_active tidak fillable: diatur oleh server, bukan dari form.
 */
#[Fillable(['name', 'phone', 'email', 'address', 'logo_path', 'timezone', 'currency', 'default_minimum_stock'])]
class Business extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return [
            'default_minimum_stock' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** Anggota bisnis beserta role-nya (many-to-many lewat business_user). */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)
            ->using(BusinessUser::class)
            ->withPivot(['id', 'role', 'is_active', 'invited_by', 'joined_at'])
            ->withTimestamps();
    }

    /** Baris keanggotaan secara langsung (berguna untuk mengubah role/status). */
    public function memberships(): HasMany
    {
        return $this->hasMany(BusinessUser::class);
    }

    public function categories(): HasMany
    {
        return $this->hasMany(Category::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function suppliers(): HasMany
    {
        return $this->hasMany(Supplier::class);
    }

    public function purchaseOrders(): HasMany
    {
        return $this->hasMany(PurchaseOrder::class);
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function stockOpnames(): HasMany
    {
        return $this->hasMany(StockOpname::class);
    }

    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }
}
