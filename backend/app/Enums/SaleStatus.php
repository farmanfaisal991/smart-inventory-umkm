<?php

namespace App\Enums;

/**
 * Status nota penjualan. Nota langsung completed saat disimpan (tanpa draft);
 * cancelled berarti stok semua barangnya sudah dikembalikan.
 */
enum SaleStatus: string
{
    case Completed = 'completed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Completed => 'Selesai',
            self::Cancelled => 'Dibatalkan',
        };
    }
}
