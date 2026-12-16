<?php

namespace App\Http\Requests;

use App\Enums\MovementType;
use App\Enums\StockInReason;
use App\Enums\StockOutReason;
use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi stok masuk dan stok keluar manual.
 *
 * - Produk wajib milik bisnis aktif, berstatus aktif, dan tidak diarsipkan.
 * - Alasan mengikuti jenis transaksi; alasan "other" wajib disertai catatan.
 * - Tanggal paling lama 30 hari ke belakang dan tidak melewati hari ini (zona waktu bisnis).
 * - idempotency_key: UUID dari frontend agar kiriman ulang tidak tercatat dua kali.
 */
class StockMovementRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:stock.record).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $business = app(CurrentBusiness::class)->business();
        $today = now($business->timezone)->toDateString();
        $oldestDate = now($business->timezone)->subDays(30)->toDateString();
        $reasons = $this->input('type') === MovementType::Out->value
            ? StockOutReason::class
            : StockInReason::class;

        return [
            'type' => [
                'required',
                Rule::enum(MovementType::class)->only([MovementType::In, MovementType::Out]),
            ],
            'product_id' => [
                'required',
                'integer',
                Rule::exists('products', 'id')
                    ->where('business_id', $business->id)
                    ->where('is_active', true)
                    ->whereNull('deleted_at'),
            ],
            // Batas atas mengikuti kolom DECIMAL(12,2).
            'quantity' => ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:9999999999.99'],
            'reason' => ['required', Rule::enum($reasons)],
            'notes' => ['nullable', 'required_if:reason,other', 'string', 'max:255'],
            'movement_date' => [
                'nullable',
                'date_format:Y-m-d',
                "after_or_equal:{$oldestDate}",
                "before_or_equal:{$today}",
            ],
            'idempotency_key' => ['required', 'uuid'],
        ];
    }

    public function messages(): array
    {
        return [
            'product_id.exists' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
            'quantity.decimal' => 'Jumlah maksimal memiliki 2 angka di belakang koma.',
            'notes.required_if' => 'Catatan wajib diisi jika alasan "Lainnya" dipilih.',
            'movement_date.after_or_equal' => 'Tanggal paling lama 30 hari ke belakang.',
            'movement_date.before_or_equal' => 'Tanggal tidak boleh melewati hari ini.',
        ];
    }

    public function attributes(): array
    {
        return [
            'type' => 'jenis transaksi',
            'idempotency_key' => 'kode transaksi',
        ];
    }
}
