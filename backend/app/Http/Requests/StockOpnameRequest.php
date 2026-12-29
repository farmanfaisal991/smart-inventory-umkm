<?php

namespace App\Http\Requests;

use App\Support\CurrentBusiness;
use Brick\Math\BigDecimal;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Simpan atau ubah draft stock opname. complete=true langsung menyesuaikan stok,
 * sehingga alasan wajib untuk setiap produk yang stok fisiknya berbeda.
 */
class StockOpnameRequest extends FormRequest
{
    // Izin diperiksa oleh middleware route (can:opname.manage).
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $business = app(CurrentBusiness::class)->business();

        return [
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.product_id' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('products', 'id')
                    ->where('business_id', $business->id)
                    ->whereNull('deleted_at'),
            ],
            // Stok yang dilihat pengguna saat menghitung; dibandingkan lagi saat penyesuaian.
            'items.*.system_stock' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
            'items.*.physical_stock' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
            'items.*.reason' => ['nullable', 'string', 'max:255'],
            'complete' => ['sometimes', 'boolean'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                if (! $this->boolean('complete') || $validator->errors()->isNotEmpty()) {
                    return;
                }

                foreach ($this->input('items', []) as $index => $item) {
                    $different = ! BigDecimal::of((string) $item['physical_stock'])
                        ->isEqualTo((string) $item['system_stock']);

                    if ($different && blank($item['reason'] ?? null)) {
                        $validator->errors()->add("items.{$index}.reason", 'Alasan wajib diisi karena stok fisik berbeda.');
                    }
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Tambahkan minimal satu produk.',
            'items.min' => 'Tambahkan minimal satu produk.',
            'items.max' => 'Satu opname maksimal 200 produk.',
            'items.*.product_id.distinct' => 'Produk ini sudah ada di daftar.',
            'items.*.product_id.exists' => 'Produk tidak ditemukan atau sudah diarsipkan.',
            'items.*.physical_stock.required' => 'Isi stok fisik.',
            'items.*.physical_stock.min' => 'Stok fisik tidak boleh minus.',
            'items.*.physical_stock.decimal' => 'Stok fisik maksimal 2 angka di belakang koma.',
        ];
    }

    public function attributes(): array
    {
        return [
            'notes' => 'catatan',
            'items.*.system_stock' => 'stok sistem',
            'items.*.physical_stock' => 'stok fisik',
            'items.*.reason' => 'alasan',
        ];
    }

    /** Kolom stock_opnames yang boleh diisi dari request. */
    public function opnameAttributes(): array
    {
        return ['notes' => $this->validated('notes')];
    }
}
