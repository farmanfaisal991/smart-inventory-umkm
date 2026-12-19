<?php

namespace App\Exceptions;

use App\Models\Sale;

/**
 * Penyimpanan atau pembatalan nota penjualan ditolak oleh aturan bisnis.
 * Stok tidak cukup dan produk tidak tersedia dilaporkan per barang lewat ValidationException.
 */
class SaleException extends BusinessRuleException
{
    public static function alreadyCancelled(Sale $sale): self
    {
        return new self("Penjualan {$sale->sale_number} sudah dibatalkan sebelumnya.", 409);
    }

    /** @param  list<string>  $names */
    public static function archivedProducts(array $names): self
    {
        return new self(
            'Produk berikut sudah diarsipkan: '.implode(', ', $names).'. Pulihkan produk terlebih dahulu.'
        );
    }

    public static function totalTooLarge(): self
    {
        return new self('Total penjualan melebihi batas yang dapat disimpan.');
    }
}
