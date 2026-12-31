<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use App\Support\LikePattern;
use Database\Factories\CustomerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Pelanggan toko, dipakai untuk penjualan kasbon (bayar nanti).
 *
 * Sisa kasbon tidak disimpan sebagai kolom, tetapi selalu dihitung dari nota kasbon yang
 * belum dibatalkan dikurangi pembayaran yang belum dibatalkan, sehingga tidak bisa selisih.
 */
#[Fillable(['name', 'phone', 'address', 'credit_limit', 'notes'])]
class Customer extends Model
{
    /** @use HasFactory<CustomerFactory> */
    use BelongsToBusiness, HasFactory, SoftDeletes;

    // Rumus SQL total kasbon dan total pembayaran satu pelanggan (customers.id dari query utama).
    private const KASBON_TOTAL_SQL = "(select coalesce(sum(sales.total_amount), 0) from sales
        where sales.customer_id = customers.id and sales.payment_method = 'kasbon' and sales.status = 'completed')";

    private const PAID_TOTAL_SQL = '(select coalesce(sum(customer_payments.amount), 0) from customer_payments
        where customer_payments.customer_id = customers.id and customer_payments.cancelled_at is null)';

    protected function casts(): array
    {
        return [
            'credit_limit' => 'decimal:2',
        ];
    }

    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(CustomerPayment::class);
    }

    // Menambah kolom kasbon_total, paid_total, dan balance (sisa kasbon) ke hasil query.
    #[Scope]
    protected function withBalance(Builder $query): void
    {
        if ($query->getQuery()->columns === null) {
            $query->select('customers.*');
        }

        $query->selectRaw(self::KASBON_TOTAL_SQL.' as kasbon_total')
            ->selectRaw(self::PAID_TOTAL_SQL.' as paid_total')
            ->selectRaw('('.self::KASBON_TOTAL_SQL.' - '.self::PAID_TOTAL_SQL.') as balance');
    }

    // Hanya pelanggan yang masih punya sisa kasbon.
    #[Scope]
    protected function withOutstandingBalance(Builder $query): void
    {
        $query->whereRaw('('.self::KASBON_TOTAL_SQL.' - '.self::PAID_TOTAL_SQL.') > 0');
    }

    // Pencarian nama atau nomor telepon.
    #[Scope]
    protected function search(Builder $query, string $term): void
    {
        $query->whereAny(['name', 'phone'], 'like', LikePattern::contains($term));
    }
}
