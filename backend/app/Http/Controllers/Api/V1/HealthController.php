<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * GET /api/v1/health — status API dan konektivitas database.
 *
 * Respons tidak memuat detail konfigurasi maupun pesan error database.
 */
class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        try {
            DB::select('SELECT 1');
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
        ], $healthy ? 200 : 503);
    }
}
