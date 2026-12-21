<?php

namespace App\Models;

use App\Enums\MovementType;
use App\Enums\StockInReason;
use App\Enums\StockOutReason;
use App\Models\Concerns\BelongsToBusiness;
use App\Support\LikePattern;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Baris buku besar stok (append-only).
 *
 * Dibuat oleh StockService; tidak pernah di-update atau dihapus.
 * Koreksi dilakukan dengan baris reversal.
 */
#[Fillable([
    'product_id',
    'type',
    'reason',
    'quantity_change',
    'stock_before',
    'stock_after',
    'movement_date',
    'notes',
    'purchase_order_id',
    'sale_id',
    'stock_opname_id',
    'reversed_movement_id',
    'idempotency_key',
    'created_by',
])]
class StockMovement extends Model
{
    use BelongsToBusiness;

    /** Append-only: tidak memiliki kolom updated_at. */
    const UPDATED_AT = null;

    protected function casts(): array
    {
        // reason sengaja tidak di-cast: isinya StockInReason atau StockOutReason tergantung type.
        return [
            'type' => MovementType::class,
            'quantity_change' => 'decimal:2',
            'stock_before' => 'decimal:2',
            'stock_after' => 'decimal:2',
            'movement_date' => 'date',
        ];
    }

    /** Label alasan sesuai jenis pergerakan, mis. "Rusak / cacat"; null jika tanpa alasan. */
    public function reasonLabel(): ?string
    {
        if ($this->reason === null) {
            return null;
        }

        $reason = match ($this->type) {
            MovementType::In => StockInReason::tryFrom($this->reason),
            MovementType::Out => StockOutReason::tryFrom($this->reason),
            default => null,
        };

        // Kode yang tidak dikenal tetap ditampilkan apa adanya.
        return $reason?->label() ?? $this->reason;
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class);
    }

    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    public function stockOpname(): BelongsTo
    {
        return $this->belongsTo(StockOpname::class);
    }

    /** Pada baris reversal: transaksi asli yang dibalik. */
    public function reversedMovement(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reversed_movement_id');
    }

    /** Pada transaksi asli: baris reversal-nya, jika ada. */
    public function reversal(): HasOne
    {
        return $this->hasOne(self::class, 'reversed_movement_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    // Staff hanya melihat pergerakan yang ia catat sendiri.
    #[Scope]
    protected function visibleTo(Builder $query, User $user): void
    {
        if (! $user->can('stock.history.view_all')) {
            $query->where('created_by', $user->id);
        }
    }

    // Cari nama atau SKU produk, termasuk produk yang diarsipkan.
    #[Scope]
    protected function searchProduct(Builder $query, string $term): void
    {
        $pattern = LikePattern::contains($term);

        $query->whereHas('product', function (Builder $query) use ($pattern) {
            $query->where(function (Builder $query) use ($pattern) {
                $query->where('name', 'like', $pattern)
                    ->orWhere('sku', 'like', $pattern);
            });
        });
    }
}
