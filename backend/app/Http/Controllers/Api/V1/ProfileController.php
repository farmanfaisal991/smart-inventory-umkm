<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\PasswordRequest;
use App\Http\Requests\ProfileRequest;
use App\Http\Resources\UserResource;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * Profil pengguna yang sedang login: nama, email, dan password.
 */
class ProfileController extends Controller
{
    /**
     * PUT /api/v1/auth/profile
     */
    public function update(ProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->fill($request->validated())->save();

        ActivityLogger::log('auth.profile_updated', 'Mengubah profil', $user);

        return response()->json([
            'message' => 'Profil berhasil disimpan.',
            'data' => new UserResource($user),
        ]);
    }

    /**
     * PUT /api/v1/auth/password
     *
     * Sesi di perangkat lain ditutup; sesi yang sedang dipakai tetap berlaku.
     */
    public function password(PasswordRequest $request): JsonResponse
    {
        $user = $request->user();

        if (! Hash::check($request->validated('current_password'), $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'Password saat ini salah.',
            ]);
        }

        $user->password = $request->validated('password');
        $user->save();

        $user->tokens()->whereKeyNot($user->currentAccessToken()->getKey())->delete();

        ActivityLogger::log('auth.password_changed', 'Mengganti password', $user);

        return response()->json(['message' => 'Password berhasil diganti.']);
    }
}
