<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Exceptions\StockException;
use App\Models\Product;
use App\Models\StockMovement;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Satu-satunya jalur perubahan products.current_stock.
 *
 * Setiap perubahan dicatat sebagai baris stock_movements dalam transaksi yang sama,
 * sehingga current_stock selalu sama dengan total quantity_change produk tersebut.
 * Perhitungan memakai BigDecimal agar hasil desimal tepat (tanpa galat float).
 */
class StockService
{
    /**
     * Mencatat perubahan stok. $quantityChange positif menambah stok, negatif mengurangi.
     *
     * $attributes: kolom tambahan stock_movements, mis. reason, notes, movement_date,
     * idempotency_key, created_by.
     *
     * Jika idempotency_key sudah pernah dipakai untuk produk dan jenis yang sama, transaksi lama
     * dikembalikan tanpa mengubah stok ($movement->wasRecentlyCreated bernilai false).
     * Model $product yang dikirim tidak ikut diperbarui; panggil refresh() bila perlu.
     *
     * @throws StockException stok menjadi minus atau idempotency_key dipakai transaksi lain
     */
    public function record(
        Product $product,
        MovementType $type,
        int|float|string $quantityChange,
        array $attributes = [],
    ): StockMovement {
        return DB::transaction(function () use ($product, $type, $quantityChange, $attributes) {
            $locked = $this->lockProduct($product);

            // Dicek setelah produk dikunci: kiriman ganda diproses bergantian,
            // sehingga kiriman kedua pasti menemukan transaksi yang disimpan kiriman pertama.
            if (isset($attributes['idempotency_key'])) {
                $existing = StockMovement::query()
                    ->where('business_id', $locked->business_id)
                    ->where('idempotency_key', $attributes['idempotency_key'])
                    ->first();

                if ($existing) {
                    if (! $existing->product()->is($locked) || $existing->type !== $type) {
                        throw StockException::idempotencyKeyReused();
                    }

                    return $existing;
                }
            }

            $change = BigDecimal::of((string) $quantityChange);

            return $this->createMovement($locked, $type, $change, $attributes);
        });
    }

    /**
     * Membatalkan satu pergerakan stok dengan baris baru bertipe reversal (jumlah berlawanan).
     *
     * Baris asli tidak diubah; reversed_movement_id menautkan keduanya.
     * Satu pergerakan hanya dapat dibatalkan sekali.
     *
     * @throws StockException sudah pernah dibatalkan atau stok menjadi minus
     */
    public function reverse(StockMovement $movement, array $attributes = []): StockMovement
    {
        return DB::transaction(function () use ($movement, $attributes) {
            $locked = $this->lockProduct($movement->product);

            // Dicek setelah produk dikunci agar dua permintaan pembatalan tidak lolos bersamaan.
            if ($movement->reversal()->exists()) {
                throw StockException::alreadyReversed();
            }

            $change = BigDecimal::of($movement->quantity_change)->negated();

            if (BigDecimal::of($locked->current_stock)->plus($change)->isNegative()) {
                throw StockException::reversalMakesStockNegative($locked);
            }

            return $this->createMovement($locked, MovementType::Reversal, $change, [
                ...$attributes,
                'reversed_movement_id' => $movement->id,
            ]);
        });
    }

    /**
     * SELECT ... FOR UPDATE: perubahan stok lain pada produk yang sama menunggu sampai
     * transaksi ini selesai, sehingga stok yang dibaca selalu nilai terbaru.
     * Produk yang diarsipkan tidak ditemukan (404) karena stoknya tidak boleh berubah.
     */
    private function lockProduct(Product $product): Product
    {
        return Product::query()->lockForUpdate()->findOrFail($product->getKey());
    }

    /** Menyimpan baris stock_movements beserta stok baru produk yang sudah dikunci. */
    private function createMovement(
        Product $locked,
        MovementType $type,
        BigDecimal $change,
        array $attributes,
    ): StockMovement {
        $before = BigDecimal::of($locked->current_stock);
        $change = $change->toScale(2);
        $after = $before->plus($change);

        if ($after->isNegative()) {
            throw StockException::insufficientStock($locked);
        }

        $movement = new StockMovement([
            ...$attributes,
            'product_id' => $locked->id,
            'type' => $type,
            'quantity_change' => (string) $change,
            'stock_before' => (string) $before,
            'stock_after' => (string) $after,
            'movement_date' => $attributes['movement_date']
                ?? now($locked->business->timezone)->toDateString(),
            'created_by' => $attributes['created_by'] ?? Auth::id(),
        ]);

        // Diisi eksplisit agar juga berjalan di luar request HTTP (seeder, perintah artisan).
        $movement->business_id = $locked->business_id;
        $movement->save();

        $locked->forceFill(['current_stock' => (string) $after])->save();

        return $movement;
    }
}
