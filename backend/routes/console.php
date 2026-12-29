<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Bersihkan token kedaluwarsa. Membutuhkan scheduler aktif di server.
Schedule::command('sanctum:prune-expired --hours=24')->daily();

// Backup database harian di luar jam toko; menyimpan BACKUP_KEEP file terbaru.
Schedule::command('db:backup')->dailyAt('23:30')->timezone('Asia/Jakarta');
