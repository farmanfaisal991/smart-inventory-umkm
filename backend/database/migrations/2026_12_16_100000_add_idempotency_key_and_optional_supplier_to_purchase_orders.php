<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tahap 8 (P-1, P-9):
 * - supplier_id boleh kosong untuk belanja tanpa supplier tetap (mis. beli tunai di pasar).
 * - idempotency_key (UUID dari frontend) mencegah pembelian tersimpan dua kali saat kirim ulang.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('purchase_orders', function (Blueprint $table) {
            $table->unsignedBigInteger('supplier_id')->nullable()->change();

            // NULL boleh berulang; nilai yang terisi unik per bisnis.
            $table->uuid('idempotency_key')->nullable()->after('notes');
            $table->unique(['business_id', 'idempotency_key']);
        });
    }

    /** Gagal jika sudah ada pembelian tanpa supplier. */
    public function down(): void
    {
        Schema::table('purchase_orders', function (Blueprint $table) {
            $table->dropUnique(['business_id', 'idempotency_key']);
            $table->dropColumn('idempotency_key');
            $table->unsignedBigInteger('supplier_id')->nullable(false)->change();
        });
    }
};
