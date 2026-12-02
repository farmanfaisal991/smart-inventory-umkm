<?php

namespace App\Models;

use App\Enums\MovementType;
use App\Enums\StockOutReason;
use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Attributes\Fillable;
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
    'product_id', 'type', 'reason', 'quantity_change', 'stock_before', 'stock_after',
    'movement_date', 'notes', 'purchase_order_id', 'stock_opname_id',
    'reversed_movement_id', 'idempotency_key', 'created_by',
])]
class StockMovement extends Model
{
    use BelongsToBusiness;

    /** Append-only: tidak memiliki kolom updated_at. */
    const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'type' => MovementType::class,
            'reason' => StockOutReason::class,
            'quantity_change' => 'decimal:2',
            'stock_before' => 'decimal:2',
            'stock_after' => 'decimal:2',
            'movement_date' => 'date',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class);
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
}
