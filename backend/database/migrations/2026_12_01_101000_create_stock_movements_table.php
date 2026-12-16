<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Buku besar stok. Setiap perubahan stok = satu baris baru di sini.
 * Baris TIDAK PERNAH diubah atau dihapus; koreksi dilakukan dengan baris "reversal".
 * Aturan: products.current_stock = SUM(quantity_change) untuk produk tersebut.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();

            // initial | in | out | purchase | adjustment | reversal
            $table->string('type', 20);
            // Alasan stok masuk (StockInReason) atau stok keluar (StockOutReason); kosong untuk jenis lain

            $table->string('reason', 30)->nullable();

            $table->decimal('quantity_change', 12, 2); // + menambah, - mengurangi
            $table->decimal('stock_before', 12, 2);
            $table->decimal('stock_after', 12, 2);
            $table->date('movement_date'); // tanggal kejadian yang diisi pengguna
            $table->string('notes', 255)->nullable();

            // Sumber transaksi (diisi salah satu, atau kosong untuk stok masuk/keluar manual)
            $table->foreignId('purchase_order_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('stock_opname_id')->nullable()->constrained()->restrictOnDelete();

            // Diisi pada baris pembalikan. UNIQUE: satu transaksi hanya bisa dibalik sekali.
            $table->foreignId('reversed_movement_id')
                ->nullable()
                ->unique()
                ->constrained('stock_movements')
                ->restrictOnDelete();

            // Kunci anti-dobel dari frontend (UUID). NULL boleh berulang.
            $table->uuid('idempotency_key')->nullable();

            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();

            // Hanya created_at: baris riwayat tidak pernah di-update
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['business_id', 'idempotency_key']);
            $table->index(['business_id', 'product_id', 'created_at']);
            $table->index(['business_id', 'type', 'movement_date']);
            $table->index(['business_id', 'movement_date']);
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE stock_movements
                ADD CONSTRAINT stock_movements_quantity_change_not_zero CHECK (quantity_change <> 0),
                ADD CONSTRAINT stock_movements_stock_before_non_negative CHECK (stock_before >= 0),
                ADD CONSTRAINT stock_movements_stock_after_non_negative CHECK (stock_after >= 0),
                ADD CONSTRAINT stock_movements_balance_consistent CHECK (stock_after = stock_before + quantity_change)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
    }
};
