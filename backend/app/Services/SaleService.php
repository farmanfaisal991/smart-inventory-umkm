<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Enums\PaymentMethod;
use App\Enums\SaleStatus;
use App\Exceptions\SaleException;
use App\Models\Business;
use App\Models\Product;
use App\Models\Sale;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Nota penjualan: penomoran, simpan (stok langsung berkurang), dan batalkan (stok kembali).
 *
 * Status: completed -> cancelled. Semua barang dalam satu nota berhasil atau gagal bersama
 * (satu database transaction). Produk dikunci berurutan menurut id agar dua transaksi yang
 * memakai produk yang sama tidak saling menunggu (deadlock). Perubahan stok selalu melalui
 * StockService. Nota kasbon menambah sisa kasbon pelanggan (lihat KasbonService).
 */
class SaleService
{
    // Batas kolom DECIMAL(15,2) untuk subtotal dan total.
    private const MAX_AMOUNT = '9999999999999.99';

    public function __construct(
        private readonly StockService $stockService,
        private readonly KasbonService $kasbonService,
    ) {}

    /**
     * Menyimpan nota dan mengurangi stok setiap barang.
     *
     * $attributes: sale_date, customer_name, notes, payment_method (paid|kasbon), customer_id
     * (wajib untuk kasbon).
     * $items: [['product_id' => int, 'quantity' => numeric, 'unit_price' => numeric], ...]
     * idempotency_key yang sudah pernah dipakai mengembalikan nota lama tanpa mengubah stok
     * ($sale->wasRecentlyCreated bernilai false).
     *
     * @throws ValidationException produk tidak tersedia, stok tidak cukup (error per barang),
     *                             atau batas kasbon pelanggan terlampaui
     */
    public function create(Business $business, array $attributes, array $items, string $idempotencyKey): Sale
    {
        return DB::transaction(function () use ($business, $attributes, $items, $idempotencyKey) {
            // Nota di toko yang sama diproses bergantian, sehingga nomor urut dan pengecekan
            // idempotency_key aman dari dua request yang datang bersamaan.
            Business::query()->lockForUpdate()->findOrFail($business->id);

            $existing = Sale::query()
                ->where('business_id', $business->id)
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existing) {
                return $existing;
            }

            $products = $this->lockProducts(array_column($items, 'product_id'));
            $this->ensureSellable($items, $products);

            $paymentMethod = PaymentMethod::from($attributes['payment_method'] ?? PaymentMethod::Paid->value);
            $customer = $paymentMethod === PaymentMethod::Kasbon
                ? $this->kasbonService->lockCustomer((int) $attributes['customer_id'])
                : null;

            $sale = new Sale(Arr::only($attributes, ['sale_date', 'customer_name', 'notes']));
            $sale->forceFill([
                'business_id' => $business->id,
                'sale_number' => $this->nextNumber($business),
                'status' => SaleStatus::Completed,
                'payment_method' => $paymentMethod,
                'customer_id' => $customer?->id,
                // Nama pelanggan ikut disimpan di nota agar tampil di cetakan dan pencarian nota.
                'customer_name' => $customer?->name ?? ($attributes['customer_name'] ?? null),
                'idempotency_key' => $idempotencyKey,
                'created_by' => Auth::id(),
            ]);
            $sale->save();

            $this->saveItems($sale, $items, $products);

            if ($customer) {
                $this->kasbonService->ensureWithinLimit($customer);
            }

            foreach ($items as $item) {
                $this->stockService->record(
                    $products[$item['product_id']],
                    MovementType::Sale,
                    (string) BigDecimal::of((string) $item['quantity'])->negated(),
                    [
                        'sale_id' => $sale->id,
                        'movement_date' => $sale->sale_date->toDateString(),
                    ],
                );
            }

            return $sale;
        });
    }

    /**
     * Membatalkan nota: stok setiap barang dikembalikan lewat pembalikan dalam satu transaksi.
     * Nota tetap tersimpan dengan status cancelled sebagai jejak audit.
     */
    public function cancel(Sale $sale, string $reason): Sale
    {
        return DB::transaction(function () use ($sale, $reason) {
            $locked = Sale::query()->lockForUpdate()->findOrFail($sale->id);

            // Dicek setelah dikunci: dari dua permintaan pembatalan bersamaan, hanya satu yang lolos.
            if ($locked->status === SaleStatus::Cancelled) {
                throw SaleException::alreadyCancelled($locked);
            }

            $movements = $locked->stockMovements()
                ->where('type', MovementType::Sale)
                ->orderBy('product_id')
                ->get();

            $products = $this->lockProducts($movements->pluck('product_id')->all());
            $archived = $products->filter(fn (Product $product) => $product->trashed());

            if ($archived->isNotEmpty()) {
                throw SaleException::archivedProducts($archived->pluck('name')->values()->all());
            }

            if ($locked->payment_method === PaymentMethod::Kasbon) {
                $this->kasbonService->ensureSaleCanBeCancelled($locked);
            }

            foreach ($movements as $movement) {
                $this->stockService->reverse($movement, [
                    'notes' => $reason,
                    'sale_id' => $locked->id,
                ]);
            }

            $locked->forceFill([
                'status' => SaleStatus::Cancelled,
                'cancelled_by' => Auth::id(),
                'cancelled_at' => now(),
                'cancel_reason' => $reason,
            ])->save();

            return $locked;
        });
    }

    /**
     * Mengunci produk berurutan menurut id, termasuk yang diarsipkan, agar statusnya bisa
     * diperiksa dengan data terbaru.
     *
     * @return Collection<int, Product> diindeks dengan id produk
     */
    private function lockProducts(array $productIds): Collection
    {
        return Product::withTrashed()
            ->whereKey($productIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
    }

    /**
     * Diperiksa ulang setelah produk dikunci, karena produk bisa dinonaktifkan atau
     * stoknya terjual kasir lain sejak request divalidasi. Error ditandai per barang
     * (items.N.*) agar frontend menampilkannya di baris yang benar.
     *
     * @param  Collection<int, Product>  $products
     */
    private function ensureSellable(array $items, Collection $products): void
    {
        $errors = [];

        foreach ($items as $index => $item) {
            $product = $products->get($item['product_id']);

            if (! $product || $product->trashed() || ! $product->is_active) {
                $errors["items.{$index}.product_id"] = 'Produk tidak ditemukan, sudah diarsipkan, atau sedang nonaktif.';
            } elseif (BigDecimal::of($product->current_stock)->isLessThan((string) $item['quantity'])) {
                $errors["items.{$index}.quantity"] = "Stok {$product->name} tidak mencukupi. "
                    ."Sisa {$product->formattedStock()}.";
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    /**
     * Menyimpan barang beserta subtotal dan harga beli saat transaksi (unit_cost), lalu total
     * nota. Semua angka dihitung di server; subtotal dibulatkan ke 2 desimal (half up).
     *
     * @param  Collection<int, Product>  $products
     */
    private function saveItems(Sale $sale, array $items, Collection $products): void
    {
        $rows = [];
        $total = BigDecimal::zero();

        foreach ($items as $item) {
            $subtotal = BigDecimal::of((string) $item['quantity'])
                ->multipliedBy((string) $item['unit_price'])
                ->toScale(2, RoundingMode::HalfUp);

            $total = $total->plus($subtotal);
            $rows[] = [
                'product_id' => $item['product_id'],
                'quantity' => (string) $item['quantity'],
                'unit_price' => (string) $item['unit_price'],
                // Harga beli dicatat sekarang agar perkiraan laba tidak berubah saat
                // harga beli produk diubah kemudian.
                'unit_cost' => $products[$item['product_id']]->purchase_price,
                'subtotal' => (string) $subtotal,
            ];
        }

        if ($total->isGreaterThan(self::MAX_AMOUNT)) {
            throw SaleException::totalTooLarge();
        }

        $sale->items()->createMany($rows);
        $sale->forceFill(['total_amount' => (string) $total->toScale(2)])->save();
    }

    /**
     * Nomor berikutnya PJ-YYYYMMDD-NNNN, urut per toko per hari menurut zona waktu toko.
     * Tanggal di nomor adalah tanggal nota dicatat, bukan tanggal penjualan yang diisi pengguna.
     */
    private function nextNumber(Business $business): string
    {
        $prefix = 'PJ-'.now($business->timezone)->format('Ymd').'-';

        // Nomor dibuat berurutan (baris bisnis dikunci), jadi nota terbaru hari ini selalu
        // memegang nomor terbesar.
        $last = Sale::query()
            ->where('business_id', $business->id)
            ->where('sale_number', 'like', $prefix.'%')
            ->latest('id')
            ->value('sale_number');

        $sequence = $last ? (int) substr($last, strlen($prefix)) + 1 : 1;

        return $prefix.str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
    }
}
