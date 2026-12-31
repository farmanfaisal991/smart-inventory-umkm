<?php

namespace App\Enums;

/**
 * Cara bayar nota penjualan. Lunas = dibayar saat itu (tunai, transfer, atau QRIS);
 * kasbon = dibayar nanti dan totalnya menambah sisa kasbon pelanggan.
 */
enum PaymentMethod: string
{
    case Paid = 'paid';
    case Kasbon = 'kasbon';

    public function label(): string
    {
        return match ($this) {
            self::Paid => 'Lunas',
            self::Kasbon => 'Kasbon',
        };
    }
}
