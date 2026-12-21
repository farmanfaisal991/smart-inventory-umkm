<?php

namespace App\Enums;

/**
 * Jenis pergerakan stok (disimpan di stock_movements.type).
 */
enum MovementType: string
{
    case Initial = 'initial';       // stok awal saat produk dibuat (+)
    case In = 'in';                 // stok masuk manual (+)
    case Out = 'out';               // stok keluar manual (-)
    case Purchase = 'purchase';     // pembelian diselesaikan (+)
    case Sale = 'sale';             // penjualan (-)
    case Adjustment = 'adjustment'; // penyesuaian hasil stock opname (+/-)
    case Reversal = 'reversal';     // pembalikan transaksi/pembelian (kebalikan asal)

    public function label(): string
    {
        return match ($this) {
            self::Initial => 'Stok awal',
            self::In => 'Stok masuk',
            self::Out => 'Stok keluar',
            self::Purchase => 'Pembelian',
            self::Sale => 'Penjualan',
            self::Adjustment => 'Penyesuaian',
            self::Reversal => 'Pembalikan',
        };
    }

    // Pembelian, penjualan, dan opname dibatalkan dari dokumennya, bukan dari riwayat stok.
    public function isReversibleFromHistory(): bool
    {
        return in_array($this, [self::Initial, self::In, self::Out], true);
    }
}
