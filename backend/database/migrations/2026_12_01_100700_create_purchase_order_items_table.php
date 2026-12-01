<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Item di dalam satu pembelian (tabel penghubung products <-> purchase_orders).
 * Tidak punya business_id: aksesnya selalu melalui purchase_orders yang sudah difilter bisnis.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('purchase_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();

            $table->decimal('quantity', 12, 2);
            $table->decimal('unit_price', 15, 2); // harga beli aktual di transaksi ini
            $table->decimal('subtotal', 15, 2);   // quantity x unit_price, dihitung server

            $table->timestamps();

            // Satu produk hanya satu baris dalam satu pembelian
            $table->unique(['purchase_order_id', 'product_id']);
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE purchase_order_items
                ADD CONSTRAINT purchase_order_items_quantity_positive CHECK (quantity > 0),
                ADD CONSTRAINT purchase_order_items_unit_price_non_negative CHECK (unit_price >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('purchase_order_items');
    }
};
