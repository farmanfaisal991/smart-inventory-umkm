<?php

namespace App\Services;

use App\Enums\MovementType;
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
     * $attributes: kolom tambahan stock_movements, mis. notes, movement_date, created_by.
     * Model $product yang dikirim tidak ikut diperbarui; panggil refresh() bila perlu.
     */
    public function record(
        Product $product,
        MovementType $type,
        int|float|string $quantityChange,
        array $attributes = [],
    ): StockMovement {
        return DB::transaction(function () use ($product, $type, $quantityChange, $attributes) {
            // SELECT ... FOR UPDATE: perubahan stok lain pada produk yang sama menunggu
            // sampai transaksi ini selesai, sehingga stock_before selalu nilai terbaru.
            $locked = Product::query()->lockForUpdate()->findOrFail($product->getKey());

            $before = BigDecimal::of($locked->current_stock);
            $change = BigDecimal::of((string) $quantityChange)->toScale(2);
            $after = $before->plus($change);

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
        });
    }
}
