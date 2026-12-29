<?php

namespace Tests\Feature;

use App\Services\DatabaseBackupService;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * Perintah db:backup dan db:restore. Proses mysqldump/mysql sendiri diuji manual
 * (lihat docs/tahap-16-deployment.md) karena membutuhkan program MySQL di mesin uji.
 */
class DatabaseBackupTest extends TestCase
{
    private string $directory;

    protected function setUp(): void
    {
        parent::setUp();

        $this->directory = storage_path('framework/testing/backups');
        File::deleteDirectory($this->directory);
        File::ensureDirectoryExists($this->directory);
        config(['backup.path' => $this->directory]);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->directory);

        parent::tearDown();
    }

    public function test_prune_keeps_only_the_newest_backups(): void
    {
        foreach (['20261201-230000', '20261202-230000', '20261203-230000'] as $time) {
            File::put("{$this->directory}/backup-toko-{$time}.sql", '-- backup');
        }
        File::put("{$this->directory}/catatan.txt", 'bukan backup');

        $deleted = app(DatabaseBackupService::class)->prune(2);

        $this->assertSame(['backup-toko-20261201-230000.sql'], array_map('basename', $deleted));
        $this->assertSame(
            ['backup-toko-20261203-230000.sql', 'backup-toko-20261202-230000.sql'],
            array_map('basename', app(DatabaseBackupService::class)->files()),
        );
        $this->assertFileExists("{$this->directory}/catatan.txt");
    }

    public function test_restore_rejects_missing_file(): void
    {
        $this->artisan('db:restore', ['file' => 'tidak-ada.sql', '--force' => true])
            ->expectsOutputToContain('File backup tidak ditemukan.')
            ->assertFailed();
    }

    public function test_restore_asks_for_confirmation_and_can_be_cancelled(): void
    {
        File::put("{$this->directory}/backup-toko-20261203-230000.sql", '-- backup');

        $this->artisan('db:restore')
            ->expectsConfirmation(
                'Seluruh data di database ['.config('database.connections.mysql.database').'] akan diganti dengan isi backup-toko-20261203-230000.sql. Lanjutkan?',
                'no',
            )
            ->expectsOutputToContain('Restore dibatalkan.')
            ->assertFailed();
    }

    public function test_backup_only_supports_mysql(): void
    {
        config(['database.default' => 'sqlite']);

        $this->artisan('db:backup')
            ->expectsOutputToContain('Backup hanya mendukung MySQL/MariaDB')
            ->assertFailed();

        $this->assertSame([], app(DatabaseBackupService::class)->files());
    }
}
