<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** API profil pengguna yang login (/auth/profile, /auth/password). */
class ProfileTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = Business::factory()->create()->owner;
    }

    public function test_user_updates_own_name_and_email(): void
    {
        $this->withToken($this->tokenFor($this->owner))
            ->putJson('/api/v1/auth/profile', ['name' => 'Farman Faisal', 'email' => 'Farman@Berkah.test'])
            ->assertOk()
            ->assertJsonPath('message', 'Profil berhasil disimpan.')
            ->assertJsonPath('data.name', 'Farman Faisal')
            ->assertJsonPath('data.email', 'farman@berkah.test');

        $this->assertDatabaseHas('users', ['id' => $this->owner->id, 'email' => 'farman@berkah.test']);
        $this->assertDatabaseHas('activity_logs', ['action' => 'auth.profile_updated', 'user_id' => $this->owner->id]);
    }

    public function test_keeping_own_email_is_allowed_but_email_of_another_account_is_rejected(): void
    {
        $other = User::factory()->create(['email' => 'ani@berkah.test']);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->putJson('/api/v1/auth/profile', ['name' => 'Nama Baru', 'email' => $this->owner->email])
            ->assertOk();

        $this->withToken($token)
            ->putJson('/api/v1/auth/profile', ['name' => 'Nama Baru', 'email' => 'ANI@berkah.test'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Email ini sudah dipakai akun lain.');

        $this->assertSame('ani@berkah.test', $other->refresh()->email);
    }

    public function test_wrong_current_password_is_rejected(): void
    {
        $this->withToken($this->tokenFor($this->owner))
            ->putJson('/api/v1/auth/password', [
                'current_password' => 'salah123',
                'password' => 'rahasia123',
                'password_confirmation' => 'rahasia123',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.current_password.0', 'Password saat ini salah.');

        $this->assertTrue(Hash::check('password', $this->owner->refresh()->password));
    }

    public function test_new_password_must_be_strong_confirmed_and_different(): void
    {
        $token = $this->tokenFor($this->owner);
        $cases = [
            ['password' => 'pendek', 'password_confirmation' => 'pendek'],
            ['password' => 'rahasia123', 'password_confirmation' => 'rahasia124'],
            ['password' => 'password', 'password_confirmation' => 'password'],
        ];

        foreach ($cases as $case) {
            $this->withToken($token)
                ->putJson('/api/v1/auth/password', ['current_password' => 'password', ...$case])
                ->assertUnprocessable()
                ->assertJsonValidationErrors('password');
        }
    }

    public function test_changing_password_closes_other_sessions_but_keeps_current_one(): void
    {
        $otherDevice = $this->tokenFor($this->owner);
        $currentDevice = $this->tokenFor($this->owner);

        $this->withToken($currentDevice)
            ->putJson('/api/v1/auth/password', [
                'current_password' => 'password',
                'password' => 'rahasia123',
                'password_confirmation' => 'rahasia123',
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Password berhasil diganti.');

        $this->assertTrue(Hash::check('rahasia123', $this->owner->refresh()->password));
        $this->assertSame(1, $this->owner->tokens()->count());

        $this->forgetLogin();
        $this->withToken($currentDevice)->getJson('/api/v1/auth/me')->assertOk();

        $this->forgetLogin();
        $this->withToken($otherDevice)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_profile_requires_login(): void
    {
        $this->putJson('/api/v1/auth/profile', ['name' => 'X', 'email' => 'x@x.test'])->assertUnauthorized();
        $this->putJson('/api/v1/auth/password', [])->assertUnauthorized();
    }
}
