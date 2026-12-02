<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Header transaksi pembelian barang dari supplier.
 * Status: draft -> completed / cancelled. Stok hanya bertambah saat completed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('purchase_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained()->restrictOnDelete();

            $table->string('po_number', 30); // format: PO-YYYYMM-NNNN
            $table->date('purchase_date');
            $table->string('status', 20)->default('draft'); // draft | completed | cancelled
            $table->decimal('total_amount', 15, 2)->default(0); // dihitung server dari item
            $table->text('notes')->nullable();

            // Jejak audit: siapa membuat, menyelesaikan, membatalkan
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('completed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason', 255)->nullable();

            $table->timestamps();

            $table->unique(['business_id', 'po_number']);
            $table->index(['business_id', 'status', 'purchase_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('purchase_orders');
    }
};
