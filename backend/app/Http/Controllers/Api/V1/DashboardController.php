<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\DashboardService;
use App\Support\CurrentBusiness;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /api/v1/dashboard — angka Beranda untuk bisnis aktif.
 *
 * Isi respons mengikuti izin role pengguna (lihat DashboardService).
 */
class DashboardController extends Controller
{
    public function __invoke(
        Request $request,
        CurrentBusiness $currentBusiness,
        DashboardService $dashboard,
    ): JsonResponse {
        return response()->json([
            'data' => $dashboard->summary($currentBusiness->business(), $request->user()),
        ]);
    }
}
