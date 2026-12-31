<?php

namespace App\Exceptions;

use App\Models\Customer;

/**
 * Pencatatan atau pembatalan kasbon ditolak oleh aturan bisnis.
 * Kesalahan per kolom (mis. jumlah melebihi sisa kasbon) dilaporkan lewat ValidationException.
 */
class KasbonException extends BusinessRuleException
{
    public static function paymentAlreadyCancelled(): self
    {
        return new self('Pembayaran ini sudah dibatalkan sebelumnya.', 409);
    }

    public static function idempotencyKeyReused(): self
    {
        return new self('Kode transaksi sudah dipakai untuk pembayaran lain. Muat ulang halaman lalu coba lagi.', 409);
    }

    public static function customerHasBalance(Customer $customer, string $balance): self
    {
        return new self("{$customer->name} masih punya sisa kasbon {$balance}. Lunasi dulu sebelum diarsipkan.");
    }

    public static function paidMoreThanRemaining(Customer $customer, string $excess): self
    {
        return new self(
            "Nota tidak dapat dibatalkan: pembayaran {$customer->name} akan lebih {$excess} dari sisa kasbonnya. "
            .'Batalkan dulu pembayaran yang berlebih (mis. uang yang dikembalikan) di halaman pelanggan.'
        );
    }
}
