<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use RuntimeException;
use Symfony\Component\Process\Process;

/**
 * Backup dan restore database MySQL/MariaDB memakai program mysqldump dan mysql.
 *
 * Password tidak ditulis di baris perintah (bisa terlihat di daftar proses); kredensial
 * diberikan lewat file opsi sementara yang dihapus setelah perintah selesai.
 */
class DatabaseBackupService
{
    public function directory(): string
    {
        return rtrim(str_replace(['/', '\\'], DIRECTORY_SEPARATOR, config('backup.path')), DIRECTORY_SEPARATOR);
    }

    /** Membuat file backup baru, mis. backup-smart_inventory-20261229-230000.sql. */
    public function backup(): string
    {
        $connection = $this->connection();
        File::ensureDirectoryExists($this->directory());

        $path = $this->directory().DIRECTORY_SEPARATOR
            .sprintf('backup-%s-%s.sql', $connection['database'], now()->format('Ymd-His'));

        $this->run([
            config('backup.mysqldump'),
            // Snapshot konsisten tanpa mengunci tabel InnoDB selama backup berjalan.
            '--single-transaction',
            '--routines',
            '--triggers',
            // Info tablespace butuh hak PROCESS yang biasanya tidak dimiliki user aplikasi.
            '--no-tablespaces',
            '--default-character-set=utf8mb4',
            '--result-file='.$path,
            $connection['database'],
        ], $connection);

        return $path;
    }

    /** Menjalankan isi file backup ke database aktif. */
    public function restore(string $path): void
    {
        $connection = $this->connection();
        $input = fopen($path, 'rb');

        try {
            $this->run([
                config('backup.mysql'),
                '--default-character-set=utf8mb4',
                $connection['database'],
            ], $connection, $input);
        } finally {
            fclose($input);
        }
    }

    /**
     * File backup, terbaru lebih dulu (nama memuat tanggal dan jam).
     *
     * @return list<string>
     */
    public function files(): array
    {
        $files = glob($this->directory().DIRECTORY_SEPARATOR.'backup-*.sql') ?: [];
        rsort($files);

        return $files;
    }

    /**
     * Menghapus backup lama sehingga tersisa $keep file terbaru.
     *
     * @return list<string> file yang dihapus
     */
    public function prune(int $keep): array
    {
        $old = array_slice($this->files(), max($keep, 1));
        File::delete($old);

        return $old;
    }

    private function connection(): array
    {
        $name = config('database.default');
        $config = config("database.connections.{$name}");

        if (! in_array($config['driver'] ?? null, ['mysql', 'mariadb'], true)) {
            throw new RuntimeException("Backup hanya mendukung MySQL/MariaDB (koneksi aktif: {$name}).");
        }

        return $config;
    }

    /** @param  resource|null  $input  isi yang dikirim ke program (untuk restore) */
    private function run(array $command, array $connection, $input = null): void
    {
        $optionsFile = tempnam(sys_get_temp_dir(), 'dbopt');
        $quote = fn (mixed $value) => '"'.addcslashes((string) $value, '"\\').'"';

        file_put_contents($optionsFile, implode(PHP_EOL, [
            '[client]',
            'host='.$quote($connection['host']),
            'port='.(int) $connection['port'],
            'user='.$quote($connection['username']),
            'password='.$quote($connection['password'] ?? ''),
        ]).PHP_EOL);

        try {
            // --defaults-extra-file wajib menjadi opsi pertama.
            array_splice($command, 1, 0, ['--defaults-extra-file='.$optionsFile]);

            $process = new Process($command, timeout: 900);
            $process->setInput($input);
            $process->run();

            if (! $process->isSuccessful()) {
                throw new RuntimeException(trim($process->getErrorOutput()) ?: 'Perintah database gagal dijalankan.');
            }
        } finally {
            @unlink($optionsFile);
        }
    }
}
