<?php

namespace App\Http\Requests;

use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Validasi pembayaran kasbon (POST /customers/{customer}/payments).
 * Tanggal tidak melewati hari ini dan paling lama 30 hari ke belakang (zona waktu toko),
 * sama dengan penjualan. Jumlah tidak boleh melebihi sisa kasbon (diperiksa KasbonService).
 */
class CustomerPaymentRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:kasbon.pay).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $timezone = app(CurrentBusiness::class)->business()->timezone;
        $today = now($timezone)->toDateString();
        $oldestDate = now($timezone)->subDays(30)->toDateString();

        return [
            'amount' => ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:9999999999999.99'],
            'payment_date' => [
                'required',
                'date_format:Y-m-d',
                "after_or_equal:{$oldestDate}",
                "before_or_equal:{$today}",
            ],
            'notes' => ['nullable', 'string', 'max:255'],
            'idempotency_key' => ['required', 'uuid'],
        ];
    }

    public function messages(): array
    {
        return [
            'amount.gt' => 'Jumlah pembayaran harus lebih dari 0.',
            'payment_date.after_or_equal' => 'Tanggal pembayaran paling lama 30 hari ke belakang.',
            'payment_date.before_or_equal' => 'Tanggal pembayaran tidak boleh melewati hari ini.',
            'decimal' => ':Attribute maksimal memiliki 2 angka di belakang koma.',
        ];
    }

    public function attributes(): array
    {
        return [
            'amount' => 'jumlah pembayaran',
            'payment_date' => 'tanggal pembayaran',
            'notes' => 'catatan',
            'idempotency_key' => 'kode transaksi',
        ];
    }

    /** @return array{amount: string, payment_date: string, notes: ?string} */
    public function paymentData(): array
    {
        return [
            'amount' => (string) $this->validated('amount'),
            'payment_date' => $this->validated('payment_date'),
            'notes' => $this->validated('notes'),
        ];
    }
}
