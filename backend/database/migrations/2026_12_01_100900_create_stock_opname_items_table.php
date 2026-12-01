<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_opname_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_opname_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();

            $table->decimal('system_stock', 12, 2);   // stok menurut aplikasi saat dikonfirmasi
            $table->decimal('physical_stock', 12, 2); // hasil hitung fisik
            $table->decimal('difference', 12, 2);     // physical_stock - system_stock
            $table->string('reason', 255)->nullable(); // wajib jika difference != 0 (dijaga validasi)

            $table->timestamps();

            $table->unique(['stock_opname_id', 'product_id']);
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE stock_opname_items
                ADD CONSTRAINT stock_opname_items_physical_stock_non_negative CHECK (physical_stock >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_opname_items');
    }
};
