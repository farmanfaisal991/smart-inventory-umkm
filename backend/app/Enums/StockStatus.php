<?php

namespace App\Enums;

/**
 * Kondisi stok produk. Dihitung dari current_stock dan minimum_stock, tidak disimpan di database.
 *
 * - out       : current_stock = 0
 * - low       : 0 < current_stock <= minimum_stock
 * - available : current_stock > minimum_stock
 */
enum StockStatus: string
{
    case Available = 'available';
    case Low = 'low';
    case Out = 'out';

    public function label(): string
    {
        return match ($this) {
            self::Available => 'Aman',
            self::Low => 'Hampir habis',
            self::Out => 'Habis',
        };
    }
}
