<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Barang di dalam satu nota penjualan.
 * Tidak punya business_id: aksesnya selalu melalui sales yang sudah difilter bisnis.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();

            $table->decimal('quantity', 12, 2);
            $table->decimal('unit_price', 15, 2); // harga jual di nota ini
            $table->decimal('unit_cost', 15, 2);  // harga beli produk saat transaksi (perkiraan laba)
            $table->decimal('subtotal', 15, 2);   // quantity x unit_price, dihitung server

            $table->timestamps();

            // Satu produk hanya satu baris dalam satu nota
            $table->unique(['sale_id', 'product_id']);
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE sale_items
                ADD CONSTRAINT sale_items_quantity_positive CHECK (quantity > 0),
                ADD CONSTRAINT sale_items_unit_price_non_negative CHECK (unit_price >= 0),
                ADD CONSTRAINT sale_items_unit_cost_non_negative CHECK (unit_cost >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('sale_items');
    }
};
