<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * Dasar penolakan aturan bisnis (stok kurang, status pembelian tidak sesuai, dsb.).
 *
 * render() membalas JSON { "message": ... } dengan status 422/409. Bukan kesalahan sistem,
 * sehingga tidak ditulis ke log. Jika dilempar di dalam DB::transaction, transaksi dibatalkan.
 */
abstract class BusinessRuleException extends RuntimeException
{
    public function __construct(string $message, private readonly int $status = 422)
    {
        parent::__construct($message);
    }

    public function report(): void {}

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage()], $this->status);
    }
}
