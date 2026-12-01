<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     * Dijalankan oleh: php artisan db:seed  atau  php artisan migrate:fresh --seed
     */
    public function run(): void
    {
        $this->call(DemoSeeder::class);
    }
}
