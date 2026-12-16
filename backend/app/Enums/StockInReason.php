<?php

namespace App\Enums;

/**
 * Alasan stok masuk manual (stock_movements.reason untuk type "in").
 *
 * Barang dari supplier dicatat lewat Pembelian, bukan stok masuk.
 */
enum StockInReason: string
{
    case Production = 'production';
    case SupplierBonus = 'supplier_bonus';
    case CustomerReturn = 'customer_return';
    case ConsignmentIn = 'consignment_in';
    case Gift = 'gift';
    case Found = 'found';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Production => 'Hasil produksi sendiri',
            self::SupplierBonus => 'Bonus dari supplier',
            self::CustomerReturn => 'Retur dari pembeli',
            self::ConsignmentIn => 'Barang titipan (konsinyasi)',
            self::Gift => 'Hadiah / pemberian',
            self::Found => 'Barang ditemukan kembali',
            self::Other => 'Lainnya',
        };
    }
}
