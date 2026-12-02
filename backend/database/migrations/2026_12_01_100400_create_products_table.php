<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();

            // Produk boleh tanpa kategori. RESTRICT: kategori yang masih dipakai tidak bisa dihapus.
            $table->foreignId('category_id')->nullable()->constrained()->restrictOnDelete();

            $table->string('sku', 50);
            $table->string('name', 150);
            $table->text('description')->nullable();
            $table->string('unit', 20); // pcs, kg, liter, pack, dus, ...

            $table->decimal('purchase_price', 15, 2)->default(0); // harga beli acuan
            $table->decimal('selling_price', 15, 2)->nullable();  // opsional

            // Diubah hanya melalui StockService bersamaan dengan pencatatan stock_movements.
            $table->decimal('current_stock', 12, 2)->default(0);
            $table->decimal('minimum_stock', 12, 2)->default(0);

            $table->string('image_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes(); // "hapus" = arsip, riwayat stok tetap utuh

            $table->unique(['business_id', 'sku']);         // SKU unik per bisnis
            $table->index(['business_id', 'name']);         // pencarian nama
            $table->index(['business_id', 'category_id']);  // filter kategori
            $table->index(['business_id', 'is_active']);    // filter status
        });

        // Pertahanan terakhir di level database: stok dan harga tidak boleh negatif.
        // CHECK constraint ditegakkan oleh MySQL 8.0.16+.
        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE products
                ADD CONSTRAINT products_current_stock_non_negative CHECK (current_stock >= 0),
                ADD CONSTRAINT products_minimum_stock_non_negative CHECK (minimum_stock >= 0),
                ADD CONSTRAINT products_purchase_price_non_negative CHECK (purchase_price >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
