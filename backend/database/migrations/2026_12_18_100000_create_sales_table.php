<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Header nota penjualan.
 * Nota langsung berstatus completed saat disimpan dan stok berkurang saat itu juga.
 * Pembatalan mengubah status menjadi cancelled; stok dikembalikan lewat pembalikan.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();

            $table->string('sale_number', 30); // format: PJ-YYYYMMDD-NNNN
            $table->date('sale_date');
            $table->string('customer_name', 100)->nullable();
            $table->string('status', 20)->default('completed'); // completed | cancelled
            $table->decimal('total_amount', 15, 2)->default(0); // dihitung server dari item
            $table->string('notes', 255)->nullable();
            $table->uuid('idempotency_key')->nullable(); // UUID dari frontend, cegah nota ganda

            // Jejak audit: siapa mencatat dan siapa membatalkan
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason', 255)->nullable();

            $table->timestamps();

            $table->unique(['business_id', 'sale_number']);
            // NULL boleh berulang; nilai yang terisi unik per bisnis.
            $table->unique(['business_id', 'idempotency_key']);
            $table->index(['business_id', 'sale_date']);
            // Daftar nota milik staff (hanya nota yang ia catat).
            $table->index(['business_id', 'created_by', 'sale_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sales');
    }
};
