<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\BusinessUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** API anggota toko (/users): tambah akun, ubah role, nonaktifkan, dan reset password. */
class MemberTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
        $this->owner->forceFill(['name' => 'Farman Faisal'])->save();
    }

    public function test_owner_lists_members_with_owner_first_and_inactive_last(): void
    {
        $this->member(BusinessRole::Staff, ['name' => 'Dedi Kurniawan'], active: false);
        $this->member(BusinessRole::Staff, ['name' => 'Budi Hartono']);
        $this->member(BusinessRole::Admin, ['name' => 'Ani Lestari']);
        $foreign = Business::factory()->create();

        $response = $this->request('GET', '/api/v1/users')
            ->assertOk()
            ->assertJsonCount(4, 'data')
            ->assertJsonPath('data.0.name', 'Farman Faisal')
            ->assertJsonPath('data.0.is_owner', true)
            ->assertJsonPath('data.0.role.label', 'Pemilik')
            ->assertJsonPath('data.1.name', 'Ani Lestari')
            ->assertJsonPath('data.2.name', 'Budi Hartono')
            ->assertJsonPath('data.3.name', 'Dedi Kurniawan')
            ->assertJsonPath('data.3.is_active', false);

        $this->assertNotContains($foreign->owner->email, $response->json('data.*.email'));
        $this->assertArrayNotHasKey('password', $response->json('data.0'));
    }

    public function test_owner_adds_member_who_can_log_in_with_initial_password(): void
    {
        $this->request('POST', '/api/v1/users', [
            'name' => 'Rina Wulandari',
            'email' => ' Rina@Berkah.test ',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
            'role' => 'staff',
        ])
            ->assertCreated()
            ->assertJsonPath('data.email', 'rina@berkah.test')
            ->assertJsonPath('data.role.value', 'staff')
            ->assertJsonPath('data.is_active', true)
            ->assertJsonPath('data.is_owner', false);

        $user = User::where('email', 'rina@berkah.test')->firstOrFail();
        $this->assertSame($this->business->id, $user->current_business_id);
        $this->assertDatabaseHas('business_user', [
            'business_id' => $this->business->id,
            'user_id' => $user->id,
            'role' => 'staff',
            'invited_by' => $this->owner->id,
        ]);
        $this->assertDatabaseHas('activity_logs', ['action' => 'user.created', 'subject_id' => $user->id]);

        $this->forgetLogin();
        $this->postJson('/api/v1/auth/login', ['email' => 'rina@berkah.test', 'password' => 'rahasia123'])
            ->assertOk()
            ->assertJsonPath('data.business.id', $this->business->id)
            ->assertJsonPath('data.role.value', 'staff');
    }

    public function test_new_member_is_validated(): void
    {
        $valid = [
            'name' => 'Rina Wulandari',
            'email' => 'rina@berkah.test',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
            'role' => 'staff',
        ];

        $this->request('POST', '/api/v1/users', [...$valid, 'email' => strtoupper($this->owner->email)])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Email ini sudah dipakai akun lain.');

        $this->request('POST', '/api/v1/users', [...$valid, 'role' => 'owner'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.role.0', 'Pilih role Admin atau Staf.');

        $this->request('POST', '/api/v1/users', [...$valid, 'password' => 'pendek', 'password_confirmation' => 'pendek'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('password');

        $this->request('POST', '/api/v1/users', [...$valid, 'password_confirmation' => 'beda12345'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('password');

        $this->assertDatabaseMissing('users', ['email' => 'rina@berkah.test']);
    }

    public function test_owner_changes_role(): void
    {
        $staff = $this->member(BusinessRole::Staff);

        $this->request('PUT', "/api/v1/users/{$staff->id}", ['role' => 'admin'])
            ->assertOk()
            ->assertJsonPath('data.role.value', 'admin');

        $this->assertSame(BusinessRole::Admin, $this->membershipOf($staff)->role);
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'user.updated',
            'subject_id' => $staff->id,
            'description' => "Mengubah akses {$staff->name}: role menjadi Admin",
        ]);

        // Role baru langsung berlaku: admin boleh melihat riwayat semua pengguna.
        $this->request('GET', '/api/v1/auth/me', user: $staff)
            ->assertOk()
            ->assertJsonPath('data.role.value', 'admin');
    }

    public function test_deactivated_member_is_logged_out_and_cannot_log_in(): void
    {
        $staff = $this->member(BusinessRole::Staff);
        $token = $this->tokenFor($staff);

        $this->request('PUT', "/api/v1/users/{$staff->id}", ['is_active' => '0'])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertSame(0, $staff->tokens()->count());

        $this->forgetLogin();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();

        $this->forgetLogin();
        $this->postJson('/api/v1/auth/login', ['email' => $staff->email, 'password' => 'password'])
            ->assertForbidden();

        $this->request('PUT', "/api/v1/users/{$staff->id}", ['is_active' => true])->assertOk();

        $this->forgetLogin();
        $this->postJson('/api/v1/auth/login', ['email' => $staff->email, 'password' => 'password'])->assertOk();
    }

    public function test_owner_resets_member_password_and_closes_its_sessions(): void
    {
        $staff = $this->member(BusinessRole::Staff);
        $this->tokenFor($staff);

        $this->request('PUT', "/api/v1/users/{$staff->id}", [
            'password' => 'gantibaru1',
            'password_confirmation' => 'gantibaru1',
        ])->assertOk();

        $this->assertSame(0, $staff->tokens()->count());

        $this->forgetLogin();
        $this->postJson('/api/v1/auth/login', ['email' => $staff->email, 'password' => 'password'])
            ->assertUnprocessable();
        $this->postJson('/api/v1/auth/login', ['email' => $staff->email, 'password' => 'gantibaru1'])
            ->assertOk();

        $log = $this->business->activityLogs()->where('action', 'user.updated')->latest('id')->first();
        $this->assertSame('diganti', $log->properties['changes']['password']);
        $this->assertStringNotContainsString('gantibaru1', json_encode($log->properties));
    }

    public function test_empty_update_changes_nothing_and_keeps_sessions(): void
    {
        $staff = $this->member(BusinessRole::Staff);
        $this->tokenFor($staff);

        $this->request('PUT', "/api/v1/users/{$staff->id}", [
            'role' => 'staff',
            'is_active' => 1,
            'password' => '',
            'password_confirmation' => '',
        ])->assertOk();

        $this->assertSame(1, $staff->tokens()->count());
        $this->assertDatabaseMissing('activity_logs', ['action' => 'user.updated']);
    }

    public function test_owner_membership_is_locked(): void
    {
        $this->request('PUT', "/api/v1/users/{$this->owner->id}", ['is_active' => false])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Role dan status pemilik toko tidak dapat diubah.');

        $this->assertTrue($this->membershipOf($this->owner)->is_active);
    }

    public function test_user_of_another_business_cannot_be_changed(): void
    {
        $foreign = Business::factory()->create();
        $foreignStaff = $this->createMember($foreign, BusinessRole::Staff);

        $this->request('PUT', "/api/v1/users/{$foreignStaff->id}", ['is_active' => false])->assertNotFound();
        $this->request('PUT', "/api/v1/users/{$foreign->owner->id}", ['password' => 'curian123', 'password_confirmation' => 'curian123'])
            ->assertNotFound();

        $this->assertTrue($foreignStaff->businesses()->first()->pivot->is_active);
    }

    public function test_password_of_account_shared_with_another_business_cannot_be_reset(): void
    {
        $other = Business::factory()->create();
        $shared = $this->createMember($other, BusinessRole::Owner);
        $this->business->users()->attach($shared->id, [
            'role' => BusinessRole::Staff->value,
            'is_active' => true,
            'joined_at' => now(),
        ]);

        $this->request('PUT', "/api/v1/users/{$shared->id}", [
            'password' => 'gantibaru1',
            'password_confirmation' => 'gantibaru1',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Password akun ini tidak dapat diganti dari sini karena akun juga terdaftar di toko lain.');

        $this->request('PUT', "/api/v1/users/{$shared->id}", ['role' => 'admin'])->assertOk();
    }

    public function test_only_owner_can_manage_users(): void
    {
        $admin = $this->member(BusinessRole::Admin);
        $staff = $this->member(BusinessRole::Staff);

        foreach ([$admin, $staff] as $user) {
            $this->request('GET', '/api/v1/users', user: $user)->assertForbidden();
            $this->request('POST', '/api/v1/users', ['name' => 'X'], $user)->assertForbidden();
            $this->request('PUT', "/api/v1/users/{$staff->id}", ['role' => 'admin'], $user)->assertForbidden();
        }

        $this->assertSame(BusinessRole::Staff, $this->membershipOf($staff)->role);
    }

    private function request(string $method, string $uri, array $data = [], ?User $user = null): TestResponse
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))->json($method, $uri, $data);
    }

    private function member(BusinessRole $role, array $attributes = [], bool $active = true): User
    {
        $user = $this->createMember($this->business, $role, $active);

        if ($attributes !== []) {
            $user->forceFill($attributes)->save();
        }

        return $user;
    }

    private function membershipOf(User $user): BusinessUser
    {
        return BusinessUser::query()
            ->where('business_id', $this->business->id)
            ->where('user_id', $user->id)
            ->firstOrFail();
    }
}
