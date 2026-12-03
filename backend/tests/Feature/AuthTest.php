<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

/**
 * Skenario AUTH-01–AUTH-09 (docs/tahap-0-analisis-perencanaan.md, bagian 15.2).
 */
class AuthTest extends TestCase
{
    use RefreshDatabase;

    private function registerPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Budi Santoso',
            'email' => 'budi@contoh.test',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
            'business_name' => 'Toko Budi',
            'business_phone' => '081234567890',
        ], $overrides);
    }

    /** AUTH-01 */
    public function test_register_creates_user_business_and_owner_membership(): void
    {
        $response = $this->postJson('/api/v1/auth/register', $this->registerPayload());

        $response->assertCreated()
            ->assertJsonPath('data.user.email', 'budi@contoh.test')
            ->assertJsonPath('data.business.name', 'Toko Budi')
            ->assertJsonPath('data.role.value', 'owner')
            ->assertJsonStructure(['message', 'data' => ['token', 'token_type', 'expires_at', 'permissions']])
            ->assertJsonMissingPath('data.user.password');

        $user = User::where('email', 'budi@contoh.test')->firstOrFail();

        $this->assertNotNull($user->current_business_id);
        $this->assertTrue(Hash::check('rahasia123', $user->password));
        $this->assertDatabaseHas('business_user', [
            'user_id' => $user->id,
            'business_id' => $user->current_business_id,
            'role' => 'owner',
            'is_active' => true,
        ]);
        $this->assertDatabaseHas('activity_logs', ['user_id' => $user->id, 'action' => 'auth.registered']);
    }

    /** AUTH-02 — email dinormalisasi ke huruf kecil sebelum dicek unik. */
    public function test_register_rejects_duplicate_email(): void
    {
        User::factory()->create(['email' => 'budi@contoh.test']);

        $this->postJson('/api/v1/auth/register', $this->registerPayload(['email' => 'BUDI@Contoh.test']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'Email sudah digunakan.']);
    }

    public function test_register_rejects_weak_or_unconfirmed_password(): void
    {
        $this->postJson('/api/v1/auth/register', $this->registerPayload([
            'password' => 'abc',
            'password_confirmation' => 'abc',
        ]))->assertUnprocessable()->assertJsonValidationErrors(['password']);

        $this->postJson('/api/v1/auth/register', $this->registerPayload([
            'password_confirmation' => 'berbeda123',
        ]))->assertUnprocessable()->assertJsonValidationErrors(['password' => 'Konfirmasi password tidak cocok.']);
    }

    /** Nomor telepon hanya menerima angka, spasi, +, -, dan tanda kurung. */
    public function test_register_validates_phone_number_format(): void
    {
        $this->postJson('/api/v1/auth/register', $this->registerPayload(['business_phone' => 'telepon-abc']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['business_phone']);

        $this->postJson('/api/v1/auth/register', $this->registerPayload(['business_phone' => '+62 812-3456-7890']))
            ->assertCreated();
    }

    /** AUTH-03 — registrasi bersifat atomik. */
    public function test_register_is_rolled_back_completely_when_a_step_fails(): void
    {
        Business::creating(function () {
            throw new RuntimeException('Simulasi kegagalan saat menyimpan bisnis');
        });

        $this->postJson('/api/v1/auth/register', $this->registerPayload())->assertServerError();

        $this->assertDatabaseMissing('users', ['email' => 'budi@contoh.test']);
        $this->assertDatabaseCount('businesses', 0);
        $this->assertDatabaseCount('business_user', 0);
    }

    /** AUTH-04 */
    public function test_login_returns_token_for_valid_credentials(): void
    {
        $business = Business::factory()->create();
        $owner = $business->owner; // UserFactory: password "password"

        $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('data.business.id', $business->id)
            ->assertJsonPath('data.role.value', 'owner')
            ->assertJsonStructure(['data' => ['token', 'expires_at']])
            ->assertJsonMissingPath('data.user.password');

        $this->assertNotNull($owner->fresh()->last_login_at);
    }

    /** AUTH-05 */
    public function test_login_rejects_wrong_password_with_generic_message(): void
    {
        $owner = Business::factory()->create()->owner;

        $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'salah-total'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'Email atau password salah.'])
            ->assertJsonMissingPath('data.token');

        $this->postJson('/api/v1/auth/login', ['email' => 'tidak-terdaftar@contoh.test', 'password' => 'apa-saja1'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'Email atau password salah.']);
    }

    /** AUTH-06 */
    public function test_login_is_rate_limited_after_five_attempts(): void
    {
        $owner = Business::factory()->create()->owner;

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'salah'])
                ->assertUnprocessable();
        }

        // Tetap ditolak walaupun kredensial benar.
        $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'password'])
            ->assertTooManyRequests();
    }

    /** AUTH-08 */
    public function test_protected_endpoint_requires_token(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();

        $this->withToken('token-palsu-123')->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_me_returns_profile_business_role_and_permissions(): void
    {
        $business = Business::factory()->create();
        $staff = $this->createMember($business, BusinessRole::Staff);

        $response = $this->withToken($this->tokenFor($staff))->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.id', $staff->id)
            ->assertJsonPath('data.business.id', $business->id)
            ->assertJsonPath('data.role.label', 'Staf')
            ->assertJsonMissingPath('data.user.password');

        $permissions = $response->json('data.permissions');
        $this->assertContains('stock.record', $permissions);
        $this->assertNotContains('products.manage', $permissions);
        $this->assertNotContains('products.view_cost', $permissions);
    }

    /** AUTH-07 */
    public function test_logout_revokes_the_current_token(): void
    {
        $owner = Business::factory()->create()->owner;
        $token = $this->tokenFor($owner);

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->forgetLogin();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_token_expires_after_seven_days(): void
    {
        $owner = Business::factory()->create()->owner;
        $token = $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'password'])
            ->json('data.token');

        $this->travel(6)->days();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();

        $this->travel(2)->days();
        $this->forgetLogin();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    /** AUTH-09 */
    public function test_deactivated_member_cannot_access_business_or_login(): void
    {
        $business = Business::factory()->create();
        $staff = $this->createMember($business, BusinessRole::Staff);
        $token = $this->tokenFor($staff);

        $business->memberships()->where('user_id', $staff->id)->update(['is_active' => false]);

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertForbidden();

        $this->forgetLogin();
        $this->postJson('/api/v1/auth/login', ['email' => $staff->email, 'password' => 'password'])
            ->assertForbidden();
    }
}
