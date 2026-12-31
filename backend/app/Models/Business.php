<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Tenant (UMKM). owner_id dan is_active dikelola server, sehingga tidak fillable.
 */
#[Fillable(['name', 'phone', 'email', 'address', 'logo_path', 'timezone', 'currency', 'default_minimum_stock'])]
class Business extends Model
{
    use HasFactory;

    public const DEFAULT_TIMEZONE = 'Asia/Jakarta';

    protected function casts(): array
    {
        return [
            'default_minimum_stock' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Zona waktu yang tidak dikenal PHP (mis. "Medan" hasil ubah manual di database) dibaca sebagai WIB,
     * agar perhitungan tanggal di seluruh aplikasi tidak gagal.
     */
    protected function timezone(): Attribute
    {
        return Attribute::get(
            fn (?string $value) => $value !== null && in_array($value, timezone_identifiers_list(), true)
                ? $value
                : self::DEFAULT_TIMEZONE,
        );
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** Anggota bisnis beserta role melalui pivot business_user. */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)
            ->using(BusinessUser::class)
            ->withPivot(['id', 'role', 'is_active', 'invited_by', 'joined_at'])
            ->withTimestamps();
    }

    /** Akses langsung ke baris keanggotaan, mis. untuk mengubah role atau status. */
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

    public function customers(): HasMany
    {
        return $this->hasMany(Customer::class);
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
