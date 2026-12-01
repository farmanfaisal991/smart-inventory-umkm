<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tabel penghubung (pivot) users <-> businesses (relasi many-to-many).
 * Menyimpan role user DI DALAM bisnis tertentu: owner, admin, atau staff.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('business_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();

            // owner | admin | staff (nilai dijaga oleh PHP Enum di Laravel)
            $table->string('role', 20);

            // false = user dinonaktifkan dan tidak boleh mengakses bisnis ini lagi
            $table->boolean('is_active')->default(true);

            $table->foreignId('invited_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('joined_at')->nullable();
            $table->timestamps();

            // Satu user hanya boleh punya satu keanggotaan di bisnis yang sama
            $table->unique(['business_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('business_user');
    }
};
