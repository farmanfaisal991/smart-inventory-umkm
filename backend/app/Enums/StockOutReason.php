<?php

namespace App\Enums;

/**
 * Alasan stok keluar (disimpan di stock_movements.reason untuk type "out").
 */
enum StockOutReason: string
{
    case Sold = 'sold';
    case Damaged = 'damaged';
    case Expired = 'expired';
    case Lost = 'lost';
    case OwnUse = 'own_use';
    case ReturnSupplier = 'return_supplier';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Sold => 'Terjual',
            self::Damaged => 'Rusak',
            self::Expired => 'Kedaluwarsa',
            self::Lost => 'Hilang',
            self::OwnUse => 'Dipakai sendiri',
            self::ReturnSupplier => 'Retur ke supplier',
            self::Other => 'Lainnya',
        };
    }
}
