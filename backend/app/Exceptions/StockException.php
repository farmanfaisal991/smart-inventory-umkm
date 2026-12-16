<?php

namespace App\Exceptions;

use App\Models\Product;
use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * Perubahan stok ditolak oleh aturan bisnis, mis. stok tidak mencukupi.
 *
 * Laravel memanggil render() secara otomatis sehingga API membalas { "message": ... }
 * dengan status yang sesuai. Jika dilempar di dalam DB::transaction, transaksi dibatalkan.
 */
class StockException extends RuntimeException
{
    public function __construct(string $message, private readonly int $status = 422)
    {
        parent::__construct($message);
    }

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

    // Penolakan aturan bisnis bukan kesalahan sistem, jadi tidak ditulis ke storage/logs.
    public function report(): void {}

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage()], $this->status);
    }
}
