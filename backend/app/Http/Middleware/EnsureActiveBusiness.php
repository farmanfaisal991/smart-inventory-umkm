<?php

namespace App\Http\Middleware;

use App\Models\BusinessUser;
use App\Support\CurrentBusiness;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Memastikan pengguna terautentikasi adalah anggota aktif dari bisnis aktifnya,
 * lalu menetapkan CurrentBusiness untuk request ini (alias: 'business').
 *
 * Bisnis aktif dibaca dari users.current_business_id, tidak pernah dari input request.
 * Harus berjalan setelah auth:sanctum dan sebelum SubstituteBindings.
 */
class EnsureActiveBusiness
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        $membership = $user?->current_business_id
            ? BusinessUser::query()
                ->with('business')
                ->where('user_id', $user->id)
                ->where('business_id', $user->current_business_id)
                ->first()
            : null;

        if (! $membership || ! $membership->is_active || ! $membership->business?->is_active) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses aktif ke bisnis ini. Hubungi pemilik usaha.',
            ], 403);
        }

        $currentBusiness = app(CurrentBusiness::class);
        $currentBusiness->set($membership->business, $membership);

        try {
            return $next($request);
        } finally {
            // Cegah konteks tenant terbawa ke request atau proses berikutnya pada worker yang sama.
            $currentBusiness->clear();
        }
    }
}
