<?php

namespace App\Console\Commands;

use App\Services\DatabaseBackupService;
use Illuminate\Console\Command;
use RuntimeException;

/**
 * Mengembalikan database dari file backup. Seluruh isi database diganti, jadi keadaan
 * saat ini dibackup dulu agar restore yang salah pilih file masih bisa dibatalkan.
 */
class RestoreDatabase extends Command
{
    protected $signature = 'db:restore
        {file? : Nama file di storage/app/backups atau path lengkap; kosong = backup terbaru}
        {--force : Jalankan tanpa konfirmasi}';

    protected $description = 'Restore database dari file backup .sql';

    public function handle(DatabaseBackupService $backups): int
    {
        $path = $this->resolvePath($backups);

        if ($path === null) {
            $this->components->error('File backup tidak ditemukan.');

            return self::FAILURE;
        }

        $database = config('database.connections.'.config('database.default').'.database');

        if (! $this->option('force') && ! $this->confirm("Seluruh data di database [{$database}] akan diganti dengan isi ".basename($path).'. Lanjutkan?')) {
            $this->components->warn('Restore dibatalkan.');

            return self::FAILURE;
        }

        try {
            $safety = $backups->backup();
            $this->components->info('Keadaan sebelum restore dibackup ke '.basename($safety));

            // Tabel yang tidak ada di file backup ikut dihapus agar hasilnya sama persis.
            $this->call('db:wipe', ['--force' => true]);
            $backups->restore($path);
        } catch (RuntimeException $exception) {
            $this->components->error('Restore gagal: '.$exception->getMessage());

            return self::FAILURE;
        }

        $this->components->info('Database berhasil dikembalikan dari '.basename($path).'.');
        $this->line('  Jika backup berasal dari versi aplikasi yang lebih lama, jalankan: php artisan migrate --force');

        return self::SUCCESS;
    }

    private function resolvePath(DatabaseBackupService $backups): ?string
    {
        $file = $this->argument('file');

        if ($file === null) {
            return $backups->files()[0] ?? null;
        }

        foreach ([$file, $backups->directory().DIRECTORY_SEPARATOR.$file] as $candidate) {
            if (is_file($candidate)) {
                return realpath($candidate);
            }
        }

        return null;
    }
}
