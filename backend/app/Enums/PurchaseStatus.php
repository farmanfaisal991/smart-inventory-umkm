<?php

namespace App\Enums;

/**
 * Status pembelian. Hanya draft yang boleh diedit; stok bertambah saat completed.
 */
enum PurchaseStatus: string
{
    case Draft = 'draft';
    case Completed = 'completed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Draft',
            self::Completed => 'Selesai',
            self::Cancelled => 'Dibatalkan',
        };
    }
}
