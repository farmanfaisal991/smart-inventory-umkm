<?php

namespace App\Exceptions;

use App\Models\Product;

/**
 * Perubahan stok ditolak oleh aturan bisnis, mis. stok tidak mencukupi.
 */
class StockException extends BusinessRuleException
{
    public static function insufficientStock(Product $product): self
    {
        return new self("Stok {$product->name} tidak mencukupi. Sisa {$product->formattedStock()}.");
    }

    public static function reversalMakesStockNegative(Product $product): self
    {
        return new self(
            "Transaksi tidak dapat dibatalkan karena stok {$product->name} tinggal "
                . "{$product->formattedStock()} sehingga akan menjadi minus."
        );
    }

    public static function alreadyReversed(): self
    {
        return new self('Transaksi ini sudah dibatalkan sebelumnya.', 409);
    }

    public static function idempotencyKeyReused(): self
    {
        return new self('Kode transaksi sudah dipakai untuk transaksi lain. Muat ulang halaman, lalu coba lagi.', 409);
    }
}
