<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Endpoint "cek kesehatan" API: GET /api/v1/health
 *
 * Dipakai untuk memastikan server API hidup dan tersambung ke database,
 * misalnya oleh frontend, Postman, atau layanan monitoring saat sudah di-deploy.
 * Sengaja TIDAK menampilkan detail rahasia (nama database, user, password, pesan error).
 */
class HealthController extends Controller
{
    /**
     * __invoke = controller yang hanya punya satu aksi,
     * sehingga di route cukup ditulis HealthController::class.
     */
    public function __invoke(): JsonResponse
    {
        try {
            DB::select('SELECT 1'); // query paling ringan untuk menguji koneksi
            $database = 'ok';
        } catch (Throwable) {
            $database = 'error';
        }

        $healthy = $database === 'ok';

        return response()->json([
            'status' => $healthy ? 'ok' : 'error',
            'app' => config('app.name'),
            'api_version' => 'v1',
            'database' => $database,
            'server_time' => now()->toIso8601String(),
        ], $healthy ? 200 : 503); // 503 = layanan sedang tidak tersedia
    }
}
