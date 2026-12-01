<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tabel businesses = identitas setiap UMKM (tenant).
 * Nilai businesses.id inilah yang disimpan sebagai business_id di tabel lain.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('businesses', function (Blueprint $table) {
            $table->id();

            // Pemilik utama bisnis. RESTRICT: user yang masih menjadi owner tidak boleh dihapus.
            $table->foreignId('owner_id')->constrained('users')->restrictOnDelete();

            $table->string('name', 150);
            $table->string('phone', 30)->nullable();
            $table->string('email', 150)->nullable();
            $table->text('address')->nullable();
            $table->string('logo_path')->nullable();

            // Pengaturan dasar bisnis
            $table->string('timezone', 50)->default('Asia/Jakarta');
            $table->char('currency', 3)->default('IDR');
            $table->decimal('default_minimum_stock', 12, 2)->default(5);

            // Untuk menonaktifkan bisnis oleh pengelola platform di masa depan
            $table->boolean('is_active')->default(true);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('businesses');
    }
};
