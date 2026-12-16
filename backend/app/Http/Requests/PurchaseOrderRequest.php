<?php

namespace App\Http\Requests;

use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi tambah (POST) dan ubah draft (PUT) pembelian.
 *
 * - Supplier opsional; jika diisi wajib milik bisnis aktif dan tidak diarsipkan.
 * - Tanggal pembelian = tanggal barang diterima: tidak melewati hari ini dan paling lama
 *   30 hari ke belakang (zona waktu bisnis).
 * - 1–100 barang; produk aktif, tidak diarsipkan, dan tidak boleh muncul dua kali.
 * - complete=true langsung menyelesaikan pembelian setelah disimpan.
 * - idempotency_key wajib saat membuat pembelian (POST).
 */
class PurchaseOrderRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:purchases.manage).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $business = app(CurrentBusiness::class)->business();
        $today = now($business->timezone)->toDateString();
        $oldestDate = now($business->timezone)->subDays(30)->toDateString();

        $rules = [
            'supplier_id' => [
                'nullable',
                'integer',
                Rule::exists('suppliers', 'id')
                    ->where('business_id', $business->id)
                    ->whereNull('deleted_at'),
            ],
            'purchase_date' => [
                'required',
                'date_format:Y-m-d',
                "after_or_equal:{$oldestDate}",
                "before_or_equal:{$today}",
            ],
            'notes' => ['nullable', 'string', 'max:1000'],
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
            'complete' => ['sometimes', 'boolean'],
        ];

        if ($this->isMethod('post')) {
            $rules['idempotency_key'] = ['required', 'uuid'];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'supplier_id.exists' => 'Supplier tidak ditemukan atau sudah diarsipkan.',
            'purchase_date.after_or_equal' => 'Tanggal pembelian paling lama 30 hari ke belakang.',
            'purchase_date.before_or_equal' => 'Tanggal pembelian tidak boleh melewati hari ini.',
            'items.required' => 'Tambahkan minimal satu barang.',
            'items.min' => 'Tambahkan minimal satu barang.',
            'items.max' => 'Satu pembelian berisi paling banyak 100 barang.',
            'items.*.product_id.distinct' => 'Produk ini sudah ada di daftar barang.',
            'items.*.product_id.exists' => 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.',
            'decimal' => ':Attribute maksimal memiliki 2 angka di belakang koma.',
        ];
    }

    public function attributes(): array
    {
        return [
            'notes' => 'catatan',
            'items.*.product_id' => 'produk',
            'items.*.quantity' => 'jumlah',
            'items.*.unit_price' => 'harga satuan',
            'complete' => 'selesaikan',
            'idempotency_key' => 'kode transaksi',
        ];
    }

    /** Data utama pembelian; kolom opsional yang tidak dikirim dianggap kosong. */
    public function purchaseAttributes(): array
    {
        return [
            'supplier_id' => $this->validated('supplier_id'),
            'purchase_date' => $this->validated('purchase_date'),
            'notes' => $this->validated('notes'),
        ];
    }
}
