<?php

namespace App\Console\Commands;

use App\Services\DatabaseBackupService;
use Illuminate\Console\Command;
use RuntimeException;

/**
 * Backup database ke storage/app/backups. Dijadwalkan harian (routes/console.php)
 * dan sebaiknya juga dijalankan manual sebelum deploy atau migrasi.
 */
class BackupDatabase extends Command
{
    protected $signature = 'db:backup {--keep= : Jumlah file backup terbaru yang disimpan (bawaan BACKUP_KEEP)}';

    protected $description = 'Backup database aplikasi ke file .sql (mysqldump)';

    public function handle(DatabaseBackupService $backups): int
    {
        try {
            $path = $backups->backup();
        } catch (RuntimeException $exception) {
            $this->components->error('Backup gagal: '.$exception->getMessage());

            return self::FAILURE;
        }

        $this->components->info(sprintf('Backup tersimpan: %s (%s KB)', $path, number_format(filesize($path) / 1024, 1)));

        $keep = (int) ($this->option('keep') ?? config('backup.keep'));

        foreach ($backups->prune($keep) as $deleted) {
            $this->line('  Dihapus (lebih lama dari '.$keep.' backup terakhir): '.basename($deleted));
        }

        return self::SUCCESS;
    }
}
