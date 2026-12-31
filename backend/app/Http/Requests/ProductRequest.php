<?php

namespace App\Http\Requests;

use App\Support\CurrentBusiness;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Validasi tambah dan ubah produk.
 *
 * - SKU unik per bisnis termasuk produk yang diarsipkan, disimpan dalam huruf besar.
 * - Kategori wajib milik bisnis aktif.
 * - current_stock tidak ada di daftar rules sehingga tidak pernah ikut tersimpan;
 *   stok hanya berubah melalui StockService.
 */
class ProductRequest extends FormRequest
{
    public const SKU_TAKEN_MESSAGE = 'SKU sudah dipakai produk lain (termasuk produk yang diarsipkan).';

    public const MESSAGES = [
        'sku.unique' => self::SKU_TAKEN_MESSAGE,
        'decimal' => ':Attribute maksimal memiliki 2 angka di belakang koma.',
    ];

    public const ATTRIBUTES = [
        'sku' => 'SKU',
        'name' => 'nama produk',
        'category_id' => 'kategori',
        'description' => 'deskripsi',
        'unit' => 'satuan',
        'purchase_price' => 'harga beli',
        'selling_price' => 'harga jual',
        'minimum_stock' => 'stok minimum',
        'initial_stock' => 'stok awal',
        'is_active' => 'status aktif',
    ];

    /** Izin diperiksa oleh middleware route (can:products.manage). */
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('sku'))) {
            $this->merge(['sku' => Str::upper($this->input('sku'))]);
        }
    }

    public function rules(): array
    {
        return self::rulesFor(app(CurrentBusiness::class)->id(), $this->route('product'));
    }

    /**
     * Aturan kolom produk. Dipakai juga oleh impor CSV (ProductImportService) agar aturan
     * tambah produk hanya ditulis di satu tempat. $ignoreProduct: produk yang sedang diubah.
     */
    public static function rulesFor(?int $businessId, mixed $ignoreProduct = null): array
    {
        return [
            'sku' => [
                'required',
                'string',
                'max:50',
                'alpha_dash:ascii',
                Rule::unique('products', 'sku')
                    ->where('business_id', $businessId)
                    ->ignore($ignoreProduct),
            ],
            'name' => ['required', 'string', 'max:150'],
            'category_id' => [
                'nullable',
                'integer',
                Rule::exists('categories', 'id')->where('business_id', $businessId),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'unit' => ['required', 'string', 'max:20'],
            // Batas atas mengikuti kolom DECIMAL(15,2) untuk harga dan DECIMAL(12,2) untuk stok.
            'purchase_price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999999.99'],
            'selling_price' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999999.99'],
            'minimum_stock' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
            'initial_stock' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return self::MESSAGES;
    }

    public function attributes(): array
    {
        return self::ATTRIBUTES;
    }
}
