<?php

namespace App\Services;

use App\Enums\PaymentMethod;
use App\Enums\SaleStatus;
use App\Exceptions\KasbonException;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\Sale;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Buku kasbon pelanggan: sisa kasbon, pembayaran (boleh dicicil), dan pembatalannya.
 *
 * Sisa kasbon = total nota kasbon yang belum dibatalkan - total pembayaran yang belum dibatalkan.
 * Baris pelanggan dikunci (lockForUpdate) setiap kali sisa kasbon diperiksa sebelum diubah, agar
 * dua transaksi untuk pelanggan yang sama diproses bergantian. Pelanggan selalu dikunci paling
 * akhir (setelah bisnis, nota, dan produk) supaya tidak terjadi deadlock.
 */
class KasbonService
{
    public function balance(Customer $customer): BigDecimal
    {
        $kasbon = Sale::query()
            ->where('customer_id', $customer->id)
            ->where('payment_method', PaymentMethod::Kasbon)
            ->where('status', SaleStatus::Completed)
            ->sum('total_amount');

        $paid = CustomerPayment::query()
            ->where('customer_id', $customer->id)
            ->whereNull('cancelled_at')
            ->sum('amount');

        return BigDecimal::of((string) $kasbon)->minus((string) $paid)->toScale(2);
    }

    /**
     * Total sisa kasbon semua pelanggan aktif dan jumlah pelanggan yang masih berutang.
     *
     * @return array{total_outstanding: string, customer_count: int}
     */
    public function outstandingSummary(): array
    {
        $row = DB::query()
            ->fromSub(Customer::query()->withBalance(), 'customers_with_balance')
            ->selectRaw('coalesce(sum(case when balance > 0 then balance else 0 end), 0) as total_outstanding')
            ->selectRaw('coalesce(sum(case when balance > 0 then 1 else 0 end), 0) as customer_count')
            ->first();

        return [
            'total_outstanding' => (string) BigDecimal::of((string) $row->total_outstanding)->toScale(2),
            'customer_count' => (int) $row->customer_count,
        ];
    }

    /** Mengunci pelanggan aktif untuk nota kasbon baru. */
    public function lockCustomer(int $customerId): Customer
    {
        $customer = Customer::query()->lockForUpdate()->find($customerId);

        if (! $customer) {
            throw ValidationException::withMessages([
                'customer_id' => 'Pelanggan tidak ditemukan atau sudah diarsipkan.',
            ]);
        }

        return $customer;
    }

    /**
     * Dipanggil setelah nota kasbon tersimpan, jadi sisa kasbon sudah termasuk nota tersebut.
     * Melewati batas kasbon membatalkan seluruh transaksi penyimpanan nota.
     */
    public function ensureWithinLimit(Customer $customer): void
    {
        if ($customer->credit_limit === null) {
            return;
        }

        $balance = $this->balance($customer);

        if ($balance->isGreaterThan($customer->credit_limit)) {
            throw ValidationException::withMessages([
                'customer_id' => "Melebihi batas kasbon {$customer->name}. Sisa kasbon menjadi "
                    .self::rupiah($balance).', batasnya '.self::rupiah($customer->credit_limit).'.',
            ]);
        }
    }

    /**
     * Nota kasbon yang dibatalkan mengurangi sisa kasbon. Ditolak jika pembayaran pelanggan sudah
     * melebihi sisa kasbon tanpa nota ini; pembayaran yang berlebih dibatalkan dulu, mis. karena
     * uangnya dikembalikan.
     */
    public function ensureSaleCanBeCancelled(Sale $sale): void
    {
        $customer = Customer::withTrashed()->lockForUpdate()->findOrFail($sale->customer_id);
        $balanceAfter = $this->balance($customer)->minus($sale->total_amount);

        if ($balanceAfter->isNegative()) {
            throw KasbonException::paidMoreThanRemaining($customer, self::rupiah($balanceAfter->abs()));
        }
    }

    /**
     * Mencatat pembayaran yang tidak melebihi sisa kasbon.
     * idempotency_key yang sudah pernah dipakai mengembalikan pembayaran lama
     * ($payment->wasRecentlyCreated bernilai false).
     *
     * @param  array{amount: string, payment_date: string, notes: ?string}  $data
     */
    public function recordPayment(Customer $customer, array $data, string $idempotencyKey): CustomerPayment
    {
        return DB::transaction(function () use ($customer, $data, $idempotencyKey) {
            $locked = Customer::query()->lockForUpdate()->findOrFail($customer->id);

            // Dicek setelah pelanggan dikunci: kiriman ganda diproses bergantian.
            $existing = CustomerPayment::query()->where('idempotency_key', $idempotencyKey)->first();

            if ($existing) {
                if ($existing->customer_id !== $locked->id) {
                    throw KasbonException::idempotencyKeyReused();
                }

                return $existing;
            }

            $balance = $this->balance($locked);

            if (BigDecimal::of($data['amount'])->isGreaterThan($balance)) {
                throw ValidationException::withMessages([
                    'amount' => $balance->isZero()
                        ? "{$locked->name} tidak punya sisa kasbon."
                        : 'Pembayaran melebihi sisa kasbon ('.self::rupiah($balance).').',
                ]);
            }

            $payment = new CustomerPayment($data);
            $payment->forceFill([
                'customer_id' => $locked->id,
                'idempotency_key' => $idempotencyKey,
                'created_by' => Auth::id(),
            ]);
            $payment->save();

            return $payment;
        });
    }

    /** Pembayaran yang dibatalkan tidak lagi mengurangi sisa kasbon; datanya tetap tersimpan. */
    public function cancelPayment(CustomerPayment $payment, string $reason): CustomerPayment
    {
        return DB::transaction(function () use ($payment, $reason) {
            $locked = CustomerPayment::query()->lockForUpdate()->findOrFail($payment->id);

            if ($locked->isCancelled()) {
                throw KasbonException::paymentAlreadyCancelled();
            }

            $locked->forceFill([
                'cancelled_at' => now(),
                'cancelled_by' => Auth::id(),
                'cancel_reason' => $reason,
            ])->save();

            return $locked;
        });
    }

    /**
     * Buku kasbon: nota kasbon dan pembayaran, terbaru lebih dulu, beserta sisa kasbon setelah
     * tiap baris. Baris yang dibatalkan tetap tampil tetapi tidak mengubah sisa.
     *
     * @return array{entries: list<array<string, mixed>>, total: int}
     */
    public function ledger(Customer $customer, int $limit = 200): array
    {
        $sales = Sale::query()
            ->where('customer_id', $customer->id)
            ->where('payment_method', PaymentMethod::Kasbon)
            ->with('creator')
            ->get()
            ->map(fn (Sale $sale) => [
                'type' => 'sale',
                'id' => $sale->id,
                'date' => $sale->sale_date->toDateString(),
                'reference' => $sale->sale_number,
                'amount' => (string) $sale->total_amount,
                'cancelled' => $sale->status === SaleStatus::Cancelled,
                'notes' => $sale->notes,
                'cancel_reason' => $sale->cancel_reason,
                'created_by' => $sale->creator?->name,
                'created_at' => $sale->created_at->toIso8601String(),
            ]);

        $payments = CustomerPayment::query()
            ->where('customer_id', $customer->id)
            ->with('creator')
            ->get()
            ->map(fn (CustomerPayment $payment) => [
                'type' => 'payment',
                'id' => $payment->id,
                'date' => $payment->payment_date->toDateString(),
                'reference' => null,
                'amount' => (string) BigDecimal::of($payment->amount)->negated()->toScale(2),
                'cancelled' => $payment->isCancelled(),
                'notes' => $payment->notes,
                'cancel_reason' => $payment->cancel_reason,
                'created_by' => $payment->creator?->name,
                'created_at' => $payment->created_at->toIso8601String(),
            ]);

        // Urut kejadian: tanggal, lalu waktu dicatat; sisa kasbon dihitung dari yang paling lama.
        $balance = BigDecimal::zero();
        $entries = $sales->concat($payments)
            ->sortBy([['date', 'asc'], ['created_at', 'asc'], ['type', 'desc'], ['id', 'asc']])
            ->map(function (array $entry) use (&$balance) {
                if (! $entry['cancelled']) {
                    $balance = $balance->plus($entry['amount']);
                }

                return [...$entry, 'balance_after' => (string) $balance->toScale(2)];
            })
            ->reverse()
            ->values();

        return ['entries' => $entries->take($limit)->all(), 'total' => $entries->count()];
    }

    /** 150000 -> "Rp 150.000", 1250.5 -> "Rp 1.250,50" */
    public static function rupiah(BigDecimal|string $value): string
    {
        $number = (float) (string) $value;
        $decimals = fmod($number, 1.0) === 0.0 ? 0 : 2;

        return 'Rp '.number_format($number, $decimals, ',', '.');
    }
}
