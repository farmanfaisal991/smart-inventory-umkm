<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            $table->string('payment_method', 20)->default('paid')->after('customer_name'); // paid | kasbon
            $table->foreignId('customer_id')
                ->nullable()
                ->after('payment_method')
                ->constrained()
                ->restrictOnDelete(); // wajib untuk nota kasbon

            $table->index(['customer_id', 'payment_method', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            $table->dropForeign(['customer_id']);
            $table->dropIndex(['customer_id', 'payment_method', 'status']);
            $table->dropColumn(['customer_id', 'payment_method']);
        });
    }
};
