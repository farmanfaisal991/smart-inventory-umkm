<?php

namespace App\Exceptions;

use App\Models\StockOpname;

/**
 * Perubahan stock opname ditolak oleh aturan bisnis (status, stok berubah, atau alasan kosong).
 */
class OpnameException extends BusinessRuleException
{
    public static function notDraft(StockOpname $opname): self
    {
        return new self("Opname {$opname->opname_number} sudah selesai sehingga tidak dapat diubah.", 409);
    }

    /** @param  list<string>  $products  mis. "Beras Premium 5 kg (sistem kini 30 karung)" */
    public static function stockChanged(array $products): self
    {
        return new self(
            'Stok berubah sejak dihitung: '.implode(', ', $products)
                .'. Muat ulang opname, periksa kembali stok fisiknya, lalu simpan ulang.',
            409,
        );
    }

    /** @param  list<string>  $names */
    public static function reasonsMissing(array $names): self
    {
        return new self('Alasan wajib diisi untuk produk yang stok fisiknya berbeda: '.implode(', ', $names).'.');
    }

    /** @param  list<string>  $names */
    public static function archivedProducts(array $names): self
    {
        return new self(
            'Produk berikut sudah diarsipkan: '.implode(', ', $names).'. Hapus dari opname atau pulihkan produknya.'
        );
    }
}
