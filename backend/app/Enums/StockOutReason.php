<?php

namespace App\Enums;

/**
 * Alasan stok keluar manual (stock_movements.reason untuk type "out").
 *
 * Barang terjual dicatat lewat Penjualan, sehingga tidak ada alasan "Terjual".
 */
enum StockOutReason: string
{
    case Damaged = 'damaged';
    case Expired = 'expired';
    case Lost = 'lost';
    case OwnUse = 'own_use';
    case ProductionMaterial = 'production_material';
    case FreeGiveaway = 'free_giveaway';
    case ReturnSupplier = 'return_supplier';
    case ConsignmentReturn = 'consignment_return';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Damaged => 'Rusak / cacat',
            self::Expired => 'Kedaluwarsa',
            self::Lost => 'Hilang',
            self::OwnUse => 'Dipakai sendiri',
            self::ProductionMaterial => 'Bahan produksi',
            self::FreeGiveaway => 'Diberikan gratis',
            self::ReturnSupplier => 'Retur ke supplier',
            self::ConsignmentReturn => 'Titipan dikembalikan ke penitip',
            self::Other => 'Lainnya',
        };
    }
}
