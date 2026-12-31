<?php

namespace App\Http\Requests;

use App\Enums\PaymentMethod;
use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi nota penjualan (POST /sales).
 *
 * - Tanggal penjualan tidak melewati hari ini dan paling lama 30 hari ke belakang
 *   (zona waktu bisnis).
 * - 1–100 barang; produk aktif, tidak diarsipkan, dan tidak boleh muncul dua kali.
 * - Harga jual wajib diisi dan boleh 0, mis. bonus "beli 2 gratis 1".
 * - Kecukupan stok diperiksa SaleService setelah produk dikunci.
 * - Kasbon wajib memilih pelanggan aktif milik bisnis ini; batas kasbon diperiksa
 *   KasbonService setelah total nota dihitung.
 */
class SaleRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:sales.record).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $business = app(CurrentBusiness::class)->business();
        $today = now($business->timezone)->toDateString();
        $oldestDate = now($business->timezone)->subDays(30)->toDateString();

        return [
            'sale_date' => [
                'required',
                'date_format:Y-m-d',
                "after_or_equal:{$oldestDate}",
                "before_or_equal:{$today}",
            ],
            'customer_name' => ['nullable', 'string', 'max:100'],
            'payment_method' => ['nullable', Rule::enum(PaymentMethod::class)],
            'customer_id' => [
                Rule::requiredIf(fn () => $this->input('payment_method') === PaymentMethod::Kasbon->value),
                'nullable',
                'integer',
                Rule::exists('customers', 'id')
                    ->where('business_id', $business->id)
                    ->whereNull('deleted_at'),
            ],
            'notes' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('products', 'id')
                    ->where('business_id', $business->id)
                    ->where('is_active', true)
                    ->whereNull('deleted_at'),
            ],
            // Batas atas mengikuti kolom DECIMAL(12,2) untuk jumlah dan DECIMAL(15,2) untuk harga.
            'items.*.quantity' => ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:9999999999.99'],
            'items.*.unit_price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999999.99'],
            'idempotency_key' => ['required', 'uuid'],
        ];
    }

    public function messages(): array
    {
        return [
            'sale_date.after_or_equal' => 'Tanggal penjualan paling lama 30 hari ke belakang.',
            'sale_date.before_or_equal' => 'Tanggal penjualan tidak boleh melewati hari ini.',
            'customer_id.required' => 'Pilih pelanggan untuk penjualan kasbon.',
            'customer_id.exists' => 'Pelanggan tidak ditemukan atau sudah diarsipkan.',
            'items.required' => 'Tambahkan minimal satu barang.',
            'items.min' => 'Tambahkan minimal satu barang.',
            'items.max' => 'Satu nota berisi paling banyak 100 barang.',
            'items.*.product_id.distinct' => 'Produk ini sudah ada di daftar barang.',
            'items.*.product_id.exists' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
            'decimal' => ':Attribute maksimal memiliki 2 angka di belakang koma.',
        ];
    }

    public function attributes(): array
    {
        return [
            'sale_date' => 'tanggal penjualan',
            'customer_name' => 'nama pembeli',
            'payment_method' => 'cara bayar',
            'customer_id' => 'pelanggan',
            'notes' => 'catatan',
            'items.*.product_id' => 'produk',
            'items.*.quantity' => 'jumlah',
            'items.*.unit_price' => 'harga jual',
            'idempotency_key' => 'kode transaksi',
        ];
    }

    /** Data utama nota; kolom opsional yang tidak dikirim dianggap kosong (cara bayar: lunas). */
    public function saleAttributes(): array
    {
        return [
            'sale_date' => $this->validated('sale_date'),
            'customer_name' => $this->validated('customer_name'),
            'notes' => $this->validated('notes'),
            'payment_method' => $this->validated('payment_method') ?? PaymentMethod::Paid->value,
            'customer_id' => $this->validated('customer_id'),
        ];
    }
}
