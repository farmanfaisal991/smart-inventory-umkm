<?php

namespace App\Models;

use App\Enums\PurchaseStatus;
use App\Models\Concerns\BelongsToBusiness;
use App\Support\LikePattern;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Header pembelian. po_number, status, total_amount, idempotency_key, dan kolom audit
 * dikelola PurchaseService, sehingga tidak fillable. supplier_id boleh kosong.
 */
#[Fillable(['supplier_id', 'purchase_date', 'notes'])]
class PurchaseOrder extends Model
{
    use BelongsToBusiness;

    protected function casts(): array
    {
        return [
            'purchase_date' => 'date',
            'status' => PurchaseStatus::class,
            'total_amount' => 'decimal:2',
            'completed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /** Termasuk supplier yang diarsipkan agar riwayat pembelian tetap utuh. */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class)->withTrashed();
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseOrderItem::class);
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function completer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'completed_by');
    }

    public function canceller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    // Pencarian nomor pembelian atau nama supplier (termasuk supplier yang diarsipkan).
    #[Scope]
    protected function search(Builder $query, string $term): void
    {
        $pattern = LikePattern::contains($term);

        $query->where(function (Builder $query) use ($pattern) {
            $query->where('po_number', 'like', $pattern)
                ->orWhereHas('supplier', fn (Builder $supplier) => $supplier->where('name', 'like', $pattern));
        });
    }
}
