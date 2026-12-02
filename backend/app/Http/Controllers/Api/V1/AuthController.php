<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\BusinessRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\BusinessResource;
use App\Http\Resources\UserResource;
use App\Models\Business;
use App\Models\BusinessUser;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Support\CurrentBusiness;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * Autentikasi berbasis token Sanctum: registrasi, login, logout, dan profil.
 */
class AuthController extends Controller
{
    /**
     * POST /api/v1/auth/register
     *
     * Membuat user, bisnis, dan keanggotaan owner secara atomik.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        [$user, $business] = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'], // di-hash oleh cast 'hashed' pada User
            ]);

            $business = $user->ownedBusinesses()->create([
                'name' => $data['business_name'],
                'phone' => $data['business_phone'] ?? null,
                'email' => $data['email'],
            ]);

            $business->users()->attach($user->id, [
                'role' => BusinessRole::Owner->value,
                'is_active' => true,
                'joined_at' => now(),
            ]);

            $user->forceFill([
                'current_business_id' => $business->id,
                'last_login_at' => now(),
            ])->save();

            ActivityLogger::log('auth.registered', "Mendaftarkan bisnis {$business->name}", $business, business: $business, user: $user);

            return [$user, $business];
        });

        return response()->json([
            'message' => 'Registrasi berhasil. Selamat datang!',
            'data' => $this->authPayload($user, $business, BusinessRole::Owner, 'registrasi'),
        ], 201);
    }

    /**
     * POST /api/v1/auth/login
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();
        $user = User::where('email', $credentials['email'])->first();

        // Pesan generik untuk mencegah enumerasi akun.
        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => 'Email atau password salah.',
            ]);
        }

        $membership = $this->findActiveMembership($user);

        if (! $membership) {
            return response()->json([
                'message' => 'Akun Anda sedang tidak aktif di bisnis mana pun. Hubungi pemilik usaha.',
            ], 403);
        }

        $user->forceFill([
            'current_business_id' => $membership->business_id,
            'last_login_at' => now(),
        ])->save();

        ActivityLogger::log('auth.login', 'Login berhasil', business: $membership->business, user: $user);

        return response()->json([
            'message' => 'Login berhasil.',
            'data' => $this->authPayload($user, $membership->business, $membership->role, $credentials['device_name'] ?? null),
        ]);
    }

    /**
     * POST /api/v1/auth/logout
     *
     * Mencabut token yang dipakai pada request ini; token perangkat lain tetap berlaku.
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->currentAccessToken()->delete();

        ActivityLogger::log('auth.logout', 'Logout', business: $user->currentBusiness, user: $user);

        return response()->json(['message' => 'Logout berhasil.']);
    }

    /**
     * GET /api/v1/auth/me
     *
     * Profil pengguna beserta bisnis aktif, role, dan daftar izin.
     */
    public function me(Request $request, CurrentBusiness $currentBusiness): JsonResponse
    {
        return response()->json([
            'data' => [
                'user' => new UserResource($request->user()),
                'business' => new BusinessResource($currentBusiness->business()),
                ...$this->rolePayload($currentBusiness->role()),
            ],
        ]);
    }

    /**
     * Mengutamakan bisnis aktif terakhir; jika sudah tidak aktif, memakai keanggotaan aktif pertama.
     */
    private function findActiveMembership(User $user): ?BusinessUser
    {
        $memberships = BusinessUser::query()
            ->with('business')
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->whereHas('business', fn ($query) => $query->where('is_active', true))
            ->get();

        return $memberships->firstWhere('business_id', $user->current_business_id) ?? $memberships->first();
    }

    /** Payload respons registrasi/login, termasuk token baru. */
    private function authPayload(User $user, Business $business, BusinessRole $role, ?string $deviceName = null): array
    {
        $expiresAt = now()->addMinutes(config('sanctum.expiration'));
        $token = $user->createToken($deviceName ?: 'web', ['*'], $expiresAt);

        return [
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'user' => new UserResource($user),
            'business' => new BusinessResource($business),
            ...$this->rolePayload($role),
        ];
    }

    private function rolePayload(BusinessRole $role): array
    {
        return [
            'role' => ['value' => $role->value, 'label' => $role->label()],
            'permissions' => config('permissions.roles.'.$role->value, []),
        ];
    }
}
