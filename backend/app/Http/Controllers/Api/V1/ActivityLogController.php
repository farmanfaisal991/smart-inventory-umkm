<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityLogResource;
use App\Models\ActivityLog;
use App\Support\CurrentBusiness;
use App\Support\LikePattern;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;

/**
 * Jejak audit toko aktif (khusus izin activity_logs.view).
 */
class ActivityLogController extends Controller
{
    /**
     * GET /api/v1/activity-logs
     *
     * Filter: user_id, search (deskripsi), date_from, date_to (tanggal menurut zona waktu toko).
     */
    public function index(Request $request, CurrentBusiness $currentBusiness): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'user_id' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string', 'max:100'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', ...($request->filled('date_from') ? ['after_or_equal:date_from'] : [])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ], ['date_to.after_or_equal' => 'Tanggal akhir tidak boleh sebelum tanggal awal.']);

        $timezone = $currentBusiness->business()->timezone;

        $logs = ActivityLog::query()
            ->with('user')
            ->when($filters['user_id'] ?? null, fn ($query, $userId) => $query->where('user_id', $userId))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('description', 'like', LikePattern::contains($search)))
            ->when($filters['date_from'] ?? null, fn ($query, $date) => $query->where('created_at', '>=', Carbon::parse($date, $timezone)->startOfDay()->utc()))
            ->when($filters['date_to'] ?? null, fn ($query, $date) => $query->where('created_at', '<=', Carbon::parse($date, $timezone)->endOfDay()->utc()))
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 20)
            ->withQueryString();

        return ActivityLogResource::collection($logs);
    }
}
