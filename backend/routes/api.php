<?php

use App\Http\Controllers\Api\V1\HealthController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
| Semua route di file ini otomatis berawalan /api (diatur di bootstrap/app.php).
| Kita tambahkan prefix "v1" sehingga alamat lengkapnya: /api/v1/...
| Versi di URL memudahkan perubahan besar di masa depan (v2) tanpa merusak aplikasi lama.
*/

Route::prefix('v1')->group(function () {
    // Publik: cek apakah API dan database berjalan
    Route::get('/health', HealthController::class);

    // Tahap 3: /auth/register, /auth/login, /auth/logout, /auth/me
    // Tahap 3 dst.: route yang dilindungi middleware auth:sanctum + bisnis aktif
});
