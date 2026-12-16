<?php

namespace App\Models;

use App\Enums\StockStatus;
use App\Models\Concerns\BelongsToBusiness;
use App\Support\LikePattern;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Produk milik satu bisnis.
 *
 * business_id dan current_stock tidak fillable: business_id ditetapkan dari bisnis aktif,
 * current_stock hanya diubah oleh StockService bersamaan dengan pencatatan stock_movements.
 */
#[Fillable([
    'category_id',
    'sku',
    'name',
    'description',
    'unit',
    'purchase_price',
    'selling_price',
    'minimum_stock',
    'image_path',
    'is_active',
])]
class Product extends Model
{
    use BelongsToBusiness, HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'purchase_price' => 'decimal:2',
            'selling_price' => 'decimal:2',
            'current_stock' => 'decimal:2',
            'minimum_stock' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function purchaseOrderItems(): HasMany
    {
        return $this->hasMany(PurchaseOrderItem::class);
    }

    //  Kondisi stok saat ini. Aturannya harus sama dengan scope whereStockStatus().
    public function stockStatus(): StockStatus
    {
        $current = (float) $this->current_stock;

        return match (true) {
            $current <= 0 => StockStatus::Out,
            $current <= (float) $this->minimum_stock => StockStatus::Low,
            default => StockStatus::Available,
        };
    }

    // Stok saat ini dalam format Indonesia beserta satuannya, mis. "12,5 kg" atau "1.250 pcs".
    public function formattedStock(): string
    {
        return $this->formatQuantity((string) $this->current_stock);
    }

    // Jumlah apa pun dalam format yang sama, tanpa tanda minus, mis. "-2.50" menjadi "2,5 kg".
    public function formatQuantity(string $quantity): string
    {
        $number = number_format(abs((float) $quantity), 2, ',', '.');

        return rtrim(rtrim($number, '0'), ',') . ' ' . $this->unit;
    }

    //  Pencarian nama atau SKU.
    #[Scope]
    protected function search(Builder $query, string $term): void
    {
        $query->whereAny(['name', 'sku'], 'like', LikePattern::contains($term));
    }

    //  Filter kondisi stok. Aturannya harus sama dengan stockStatus().
    #[Scope]
    protected function whereStockStatus(Builder $query, StockStatus $status): void
    {
        match ($status) {
            StockStatus::Out => $query->where('current_stock', '<=', 0),
            StockStatus::Low => $query->where('current_stock', '>', 0)
                ->whereColumn('current_stock', '<=', 'minimum_stock'),
            StockStatus::Available => $query->whereColumn('current_stock', '>', 'minimum_stock'),
        };
    }
}
