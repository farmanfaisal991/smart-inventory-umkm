<?php

/*
|--------------------------------------------------------------------------
| Backup database
|--------------------------------------------------------------------------
| Dipakai perintah db:backup dan db:restore. mysqldump dan mysql harus terpasang
| di server; isi path lengkap jika program tersebut tidak ada di PATH.
*/

return [

    'mysqldump' => env('BACKUP_MYSQLDUMP', 'mysqldump'),

    'mysql' => env('BACKUP_MYSQL', 'mysql'),

    // Di dalam storage/app sehingga tidak ikut ter-commit dan tidak dapat diakses dari web.
    'path' => storage_path('app/backups'),

    // Jumlah file backup terbaru yang disimpan; yang lebih lama dihapus otomatis.
    'keep' => (int) env('BACKUP_KEEP', 14),

];
