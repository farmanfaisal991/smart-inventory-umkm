<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Pembayaran kasbon pelanggan (boleh dicicil). Pembayaran yang salah catat dibatalkan
 * (cancelled_at terisi), bukan dihapus, sehingga jejaknya tetap ada.
 * customer_id, idempotency_key, dan kolom audit dikelola KasbonService.
 */
#[Fillable(['amount', 'payment_date', 'notes'])]
class CustomerPayment extends Model
{
    use BelongsToBusiness;

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'payment_date' => 'date',
            'cancelled_at' => 'datetime',
        ];
    }

    // withTrashed: pembayaran pelanggan yang sudah diarsipkan tetap menampilkan namanya.
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function canceller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    public function isCancelled(): bool
    {
        return $this->cancelled_at !== null;
    }
}
