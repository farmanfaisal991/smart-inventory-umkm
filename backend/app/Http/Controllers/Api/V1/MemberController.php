<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\BusinessRole;
use App\Exceptions\MemberException;
use App\Http\Controllers\Controller;
use App\Http\Requests\MemberStoreRequest;
use App\Http\Requests\MemberUpdateRequest;
use App\Http\Resources\MemberResource;
use App\Models\BusinessUser;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Support\CurrentBusiness;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

/**
 * Anggota toko aktif (khusus izin users.manage). User bukan data tenant, jadi keanggotaan
 * selalu dicari lewat business_id toko aktif; user toko lain menghasilkan 404.
 */
class MemberController extends Controller
{
    /**
     * GET /api/v1/users
     *
     * Pemilik lebih dulu, lalu anggota aktif, lalu urut nama.
     */
    public function index(CurrentBusiness $currentBusiness): AnonymousResourceCollection
    {
        $members = BusinessUser::query()
            ->with('user')
            ->join('users', 'users.id', '=', 'business_user.user_id')
            ->where('business_user.business_id', $currentBusiness->id())
            ->orderByRaw("business_user.role = 'owner' DESC")
            ->orderByDesc('business_user.is_active')
            ->orderBy('users.name')
            ->select('business_user.*')
            ->get();

        return MemberResource::collection($members);
    }

    /**
     * POST /api/v1/users
     *
     * Membuat akun baru beserta keanggotaannya dalam satu transaksi.
     */
    public function store(MemberStoreRequest $request, CurrentBusiness $currentBusiness): JsonResponse
    {
        $data = $request->validated();
        $business = $currentBusiness->business();

        $membership = DB::transaction(function () use ($data, $business, $request) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
            ]);
            $user->forceFill(['current_business_id' => $business->id])->save();

            return BusinessUser::query()->create([
                'business_id' => $business->id,
                'user_id' => $user->id,
                'role' => $data['role'],
                'is_active' => true,
                'invited_by' => $request->user()->id,
                'joined_at' => now(),
            ]);
        });

        $membership->load('user');

        ActivityLogger::log(
            'user.created',
            "Menambahkan {$membership->user->name} sebagai {$membership->role->label()}",
            $membership->user,
        );

        return response()->json([
            'message' => 'Pengguna berhasil ditambahkan. Berikan email dan password awal kepada yang bersangkutan.',
            'data' => new MemberResource($membership),
        ], 201);
    }

    /**
     * PUT /api/v1/users/{user}
     *
     * Menonaktifkan anggota atau mengganti passwordnya juga menutup semua sesi login orang tersebut.
     */
    public function update(MemberUpdateRequest $request, User $user, CurrentBusiness $currentBusiness): JsonResponse
    {
        $membership = BusinessUser::query()
            ->where('business_id', $currentBusiness->id())
            ->where('user_id', $user->id)
            ->firstOrFail();

        if ($membership->role === BusinessRole::Owner) {
            throw MemberException::ownerLocked();
        }

        $data = $request->validated();
        $changes = [];

        if (! empty($data['password']) && $user->businesses()->where('businesses.id', '!=', $membership->business_id)->exists()) {
            throw MemberException::sharedAccount();
        }

        if (isset($data['role']) && $data['role'] !== $membership->role->value) {
            $changes['role'] = ['before' => $membership->role->value, 'after' => $data['role']];
            $membership->role = BusinessRole::from($data['role']);
        }

        // "1"/"0" dari form juga lolos aturan boolean, jadi nilainya diseragamkan dulu.
        $isActive = array_key_exists('is_active', $data) ? $request->boolean('is_active') : $membership->is_active;

        if ($isActive !== $membership->is_active) {
            $changes['is_active'] = ['before' => $membership->is_active, 'after' => $isActive];
            $membership->is_active = $isActive;
        }

        $membership->save();

        if (! empty($data['password'])) {
            $user->password = $data['password'];
            $user->save();
            $changes['password'] = 'diganti';
        }

        if (isset($changes['password']) || (isset($changes['is_active']) && ! $membership->is_active)) {
            $user->tokens()->delete();
        }

        if ($changes !== []) {
            ActivityLogger::log(
                'user.updated',
                "Mengubah akses {$user->name}: ".$this->describeChanges($changes, $membership),
                $user,
                ['changes' => $changes],
            );
        }

        return response()->json([
            'message' => 'Data pengguna berhasil diperbarui.',
            'data' => new MemberResource($membership->load('user')),
        ]);
    }

    /** Mis. "role menjadi Admin, dinonaktifkan, password direset". */
    private function describeChanges(array $changes, BusinessUser $membership): string
    {
        $parts = [];

        if (isset($changes['role'])) {
            $parts[] = 'role menjadi '.$membership->role->label();
        }

        if (isset($changes['is_active'])) {
            $parts[] = $membership->is_active ? 'diaktifkan' : 'dinonaktifkan';
        }

        if (isset($changes['password'])) {
            $parts[] = 'password direset';
        }

        return implode(', ', $parts);
    }
}
