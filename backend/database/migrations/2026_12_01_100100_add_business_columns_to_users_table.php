<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Menambah kolom ke tabel users bawaan Laravel.
 * Dibuat terpisah karena users dan businesses saling merujuk:
 * users dibuat dulu, lalu businesses, baru kolom ini ditambahkan.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Bisnis yang sedang aktif untuk user ini. Ditentukan server, bukan dari request.
            // SET NULL: jika bisnis dihapus, user tetap ada tanpa bisnis aktif.
            $table->foreignId('current_business_id')
                ->nullable()
                ->after('password')
                ->constrained('businesses')
                ->nullOnDelete();

            $table->timestamp('last_login_at')->nullable()->after('current_business_id');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Hapus foreign key + kolomnya sekaligus
            $table->dropConstrainedForeignId('current_business_id');
            $table->dropColumn('last_login_at');
        });
    }
};
