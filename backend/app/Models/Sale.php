<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\SaleStatus;
use App\Models\Concerns\BelongsToBusiness;
use App\Support\LikePattern;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Nota penjualan. sale_number, status, total_amount, payment_method, customer_id,
 * idempotency_key, dan kolom audit dikelola SaleService, sehingga tidak fillable.
 */
#[Fillable(['sale_date', 'customer_name', 'notes'])]
class Sale extends Model
{
    use BelongsToBusiness;

    protected function casts(): array
    {
        return [
            'sale_date' => 'date',
            'status' => SaleStatus::class,
            'payment_method' => PaymentMethod::class,
            'total_amount' => 'decimal:2',
            'cancelled_at' => 'datetime',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(SaleItem::class);
    }

    // Pelanggan nota kasbon. withTrashed: nota lama tetap menampilkan pelanggan yang diarsipkan.
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function canceller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    /**
     * Perkiraan laba = total - jumlah (kuantitas x harga beli saat transaksi).
     * Memakai unit_cost, bukan harga beli produk saat ini, agar laba nota lama tidak ikut berubah.
     * Biaya tiap barang dibulatkan ke 2 desimal (half up). Memakai relasi items yang sudah di-load.
     */
    public function estimatedProfit(): string
    {
        $cost = $this->items->reduce(
            fn (BigDecimal $sum, SaleItem $item) => $sum->plus(
                BigDecimal::of($item->quantity)
                    ->multipliedBy($item->unit_cost)
                    ->toScale(2, RoundingMode::HalfUp),
            ),
            BigDecimal::zero(),
        );

        return (string) BigDecimal::of($this->total_amount)->minus($cost)->toScale(2);
    }

    // Tanpa izin sales.view_all (staff), pengguna hanya melihat nota yang ia catat sendiri.
    #[Scope]
    protected function visibleTo(Builder $query, User $user): void
    {
        if (! $user->can('sales.view_all')) {
            $query->where('created_by', $user->id);
        }
    }

    // Pencarian nomor nota atau nama pembeli.
    #[Scope]
    protected function search(Builder $query, string $term): void
    {
        $pattern = LikePattern::contains($term);

        $query->where(function (Builder $query) use ($pattern) {
            $query->where('sale_number', 'like', $pattern)
                ->orWhere('customer_name', 'like', $pattern);
        });
    }
}
