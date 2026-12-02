<?php

namespace Tests;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /** Membuat user anggota $business dengan $role dan menjadikannya bisnis aktif. */
    protected function createMember(Business $business, BusinessRole $role, bool $active = true): User
    {
        $user = User::factory()->create();

        $business->users()->attach($user->id, [
            'role' => $role->value,
            'is_active' => $active,
            'joined_at' => now(),
        ]);

        $user->forceFill(['current_business_id' => $business->id])->save();

        return $user;
    }

    /** Token Sanctum persisten untuk $user. */
    protected function tokenFor(User $user): string
    {
        return $user->createToken('test')->plainTextToken;
    }

    /** Reset guard yang di-cache agar request berikutnya diautentikasi ulang. */
    protected function forgetLogin(): void
    {
        $this->app['auth']->forgetGuards();
    }
}
