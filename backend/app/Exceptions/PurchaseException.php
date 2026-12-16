<?php

namespace App\Exceptions;

use App\Models\PurchaseOrder;

/**
 * Perubahan pembelian ditolak oleh aturan bisnis (status, produk, atau total).
 */
class PurchaseException extends BusinessRuleException
{
    public static function notDraft(PurchaseOrder $purchase): self
    {
        $status = mb_strtolower($purchase->status->label());

        return new self("Pembelian {$purchase->po_number} sudah {$status} sehingga tidak dapat diubah.", 409);
    }

    public static function alreadyCancelled(PurchaseOrder $purchase): self
    {
        return new self("Pembelian {$purchase->po_number} sudah dibatalkan sebelumnya.", 409);
    }

    /** @param  list<string>  $names */
    public static function unavailableProducts(array $names): self
    {
        return new self(
            'Produk berikut sudah nonaktif atau diarsipkan: ' . implode(', ', $names)
                . '. Ubah draft untuk mengganti atau menghapusnya.'
        );
    }

    /** @param  list<string>  $names */
    public static function archivedProducts(array $names): self
    {
        return new self(
            'Produk berikut sudah diarsipkan: ' . implode(', ', $names) . '. Pulihkan produk terlebih dahulu.'
        );
    }

    public static function reasonRequired(): self
    {
        return new self('Alasan pembatalan wajib diisi untuk pembelian yang sudah selesai.');
    }

    public static function totalTooLarge(): self
    {
        return new self('Total pembelian melebihi batas yang dapat disimpan.');
    }
}
