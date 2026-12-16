<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Enums\PurchaseStatus;
use App\Exceptions\PurchaseException;
use App\Models\Business;
use App\Models\Product;
use App\Models\PurchaseOrder;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Pembelian barang: penomoran, simpan draft, selesaikan (stok bertambah), dan batalkan.
 *
 * Status: draft -> completed / cancelled, completed -> cancelled (stok dibalik).
 * Baris pembelian dikunci sebelum statusnya diubah, lalu produk dikunci berurutan menurut id
 * agar dua transaksi yang memakai produk yang sama tidak saling menunggu (deadlock).
 * Perubahan stok selalu melalui StockService.
 */
class PurchaseService
{
    // Batas kolom DECIMAL(15,2) untuk subtotal dan total.
    private const MAX_AMOUNT = '9999999999999.99';

    public function __construct(private readonly StockService $stockService) {}

    /**
     * Membuat pembelian berstatus draft, lalu langsung menyelesaikannya jika $complete.
     *
     * $items: [['product_id' => int, 'quantity' => numeric, 'unit_price' => numeric], ...]
     * idempotency_key yang sudah pernah dipakai mengembalikan pembelian lama tanpa perubahan
     * ($purchase->wasRecentlyCreated bernilai false).
     */
    public function create(
        Business $business,
        array $attributes,
        array $items,
        bool $complete,
        string $idempotencyKey,
    ): PurchaseOrder {
        return DB::transaction(function () use ($business, $attributes, $items, $complete, $idempotencyKey) {
            // Pembuatan pembelian di toko yang sama diproses bergantian, sehingga nomor urut
            // dan pengecekan idempotency_key aman dari dua request yang datang bersamaan.
            Business::query()->lockForUpdate()->findOrFail($business->id);

            $existing = PurchaseOrder::query()
                ->where('business_id', $business->id)
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existing) {
                return $existing;
            }

            if ($complete) {
                $this->lockProducts(array_column($items, 'product_id'));
            }

            $purchase = new PurchaseOrder($attributes);
            $purchase->forceFill([
                'business_id' => $business->id,
                'po_number' => $this->nextNumber($business),
                'status' => PurchaseStatus::Draft,
                'idempotency_key' => $idempotencyKey,
                'created_by' => Auth::id(),
            ]);
            $purchase->save();

            $this->saveItems($purchase, $items);

            return $complete ? $this->completeLocked($purchase) : $purchase;
        });
    }

    /**
     * Mengubah draft: data utama diperbarui dan seluruh daftar barang diganti.
     * Jika $complete, pembelian langsung diselesaikan dalam transaksi yang sama.
     */
    public function update(PurchaseOrder $purchase, array $attributes, array $items, bool $complete): PurchaseOrder
    {
        return DB::transaction(function () use ($purchase, $attributes, $items, $complete) {
            $locked = $this->lockDraft($purchase);

            if ($complete) {
                $this->lockProducts(array_column($items, 'product_id'));
            }

            $locked->fill($attributes)->save();
            $locked->items()->delete();
            $this->saveItems($locked, $items);

            return $complete ? $this->completeLocked($locked) : $locked;
        });
    }

    /** Menyelesaikan draft: stok setiap barang bertambah dan harga beli produk diperbarui. */
    public function complete(PurchaseOrder $purchase): PurchaseOrder
    {
        return DB::transaction(fn() => $this->completeLocked($this->lockDraft($purchase)));
    }

    /**
     * Membatalkan pembelian.
     * - draft: hanya status yang berubah.
     * - completed: wajib beralasan dan berizin purchases.cancel_completed; stok semua barang
     *   dikembalikan lewat pembalikan dalam satu transaksi (semua barang atau tidak sama sekali).
     *
     * @throws AuthorizationException pembelian selesai dibatalkan tanpa izin
     */
    public function cancel(PurchaseOrder $purchase, ?string $reason, bool $canCancelCompleted): PurchaseOrder
    {
        return DB::transaction(function () use ($purchase, $reason, $canCancelCompleted) {
            $locked = PurchaseOrder::query()->lockForUpdate()->findOrFail($purchase->id);

            if ($locked->status === PurchaseStatus::Cancelled) {
                throw PurchaseException::alreadyCancelled($locked);
            }

            // Dicek setelah dikunci: status bisa berubah oleh request lain sejak data dibaca.
            if ($locked->status === PurchaseStatus::Completed) {
                if (! $canCancelCompleted) {
                    throw new AuthorizationException;
                }

                if (blank($reason)) {
                    throw PurchaseException::reasonRequired();
                }

                $this->reverseStock($locked, $reason);
            }

            $locked->forceFill([
                'status' => PurchaseStatus::Cancelled,
                'cancelled_by' => Auth::id(),
                'cancelled_at' => now(),
                'cancel_reason' => $reason,
            ])->save();

            return $locked;
        });
    }

    /** Mengunci pembelian dan memastikan statusnya masih draft. */
    private function lockDraft(PurchaseOrder $purchase): PurchaseOrder
    {
        $locked = PurchaseOrder::query()->lockForUpdate()->findOrFail($purchase->id);

        if ($locked->status !== PurchaseStatus::Draft) {
            throw PurchaseException::notDraft($locked);
        }

        return $locked;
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

    /** $purchase harus sudah dikunci dan berstatus draft. */
    private function completeLocked(PurchaseOrder $purchase): PurchaseOrder
    {
        $items = $purchase->items()->orderBy('product_id')->get();
        $products = $this->lockProducts($items->pluck('product_id')->all());

        $unavailable = $products->filter(fn(Product $product) => $product->trashed() || ! $product->is_active);

        if ($unavailable->isNotEmpty()) {
            throw PurchaseException::unavailableProducts($unavailable->pluck('name')->values()->all());
        }

        foreach ($items as $item) {
            $product = $products[$item->product_id];

            $this->stockService->record($product, MovementType::Purchase, $item->quantity, [
                'purchase_order_id' => $purchase->id,
                'movement_date' => $purchase->purchase_date->toDateString(),
            ]);

            $this->updatePurchasePrice($product, $item->unit_price, $purchase);
        }

        $purchase->forceFill([
            'status' => PurchaseStatus::Completed,
            'completed_by' => Auth::id(),
            'completed_at' => now(),
        ])->save();

        return $purchase;
    }

    /**
     * P-6: harga beli acuan produk mengikuti harga pembelian terakhir yang selesai.
     * Harga 0 (barang gratis) tidak dipakai agar nilai persediaan tidak menjadi 0.
     */
    private function updatePurchasePrice(Product $product, string $unitPrice, PurchaseOrder $purchase): void
    {
        if (! BigDecimal::of($unitPrice)->isPositive()) {
            return;
        }

        $before = $product->purchase_price;
        $product->purchase_price = $unitPrice;

        if (! $product->isDirty('purchase_price')) {
            return;
        }

        $product->save();

        ActivityLogger::log(
            'product.purchase_price_updated',
            "Harga beli {$product->name} diperbarui dari pembelian {$purchase->po_number}",
            $product,
            ['before' => $before, 'after' => $product->purchase_price],
        );
    }

    /** Membalik semua pergerakan stok "purchase" milik pembelian ini. */
    private function reverseStock(PurchaseOrder $purchase, string $reason): void
    {
        $movements = $purchase->stockMovements()
            ->where('type', MovementType::Purchase)
            ->orderBy('product_id')
            ->get();

        $products = $this->lockProducts($movements->pluck('product_id')->all());
        $archived = $products->filter(fn(Product $product) => $product->trashed());

        if ($archived->isNotEmpty()) {
            throw PurchaseException::archivedProducts($archived->pluck('name')->values()->all());
        }

        foreach ($movements as $movement) {
            $this->stockService->reverse($movement, [
                'notes' => $reason,
                'purchase_order_id' => $purchase->id,
            ]);
        }
    }

    /**
     * Menyimpan barang beserta subtotal, lalu total pembelian. Semua angka dihitung di server;
     * subtotal dibulatkan ke 2 desimal (half up), total = jumlah subtotal.
     */
    private function saveItems(PurchaseOrder $purchase, array $items): void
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
                'subtotal' => (string) $subtotal,
            ];
        }

        if ($total->isGreaterThan(self::MAX_AMOUNT)) {
            throw PurchaseException::totalTooLarge();
        }

        $purchase->items()->createMany($rows);
        $purchase->forceFill(['total_amount' => (string) $total->toScale(2)])->save();
    }

    /** Nomor berikutnya PO-YYYYMM-NNNN, urut per toko per bulan menurut zona waktu toko. */
    private function nextNumber(Business $business): string
    {
        $prefix = 'PO-' . now($business->timezone)->format('Ym') . '-';

        // Nomor dibuat berurutan (baris bisnis dikunci), jadi pembelian terbaru di bulan ini
        // selalu memegang nomor terbesar.
        $last = PurchaseOrder::query()
            ->where('business_id', $business->id)
            ->where('po_number', 'like', $prefix . '%')
            ->latest('id')
            ->value('po_number');

        $sequence = $last ? (int) substr($last, strlen($prefix)) + 1 : 1;

        return $prefix . str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
    }
}
