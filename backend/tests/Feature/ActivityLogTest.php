<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** API log aktivitas (/activity-logs). */
class ActivityLogTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    public function test_owner_sees_newest_logs_of_own_business_only(): void
    {
        $other = Business::factory()->create();
        $this->log($this->business, $this->owner, 'Menambah produk Beras', '2026-12-28 02:00:00');
        $this->log($this->business, $this->owner, 'Mencatat stok masuk Gula', '2026-12-28 03:00:00');
        $this->log($other, $other->owner, 'Rahasia toko lain', '2026-12-28 04:00:00');

        $response = $this->request('/api/v1/activity-logs')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.description', 'Mencatat stok masuk Gula')
            ->assertJsonPath('data.0.user.id', $this->owner->id)
            ->assertJsonPath('meta.total', 2);

        $this->assertNotContains('Rahasia toko lain', $response->json('data.*.description'));
        $this->assertArrayNotHasKey('user_agent', $response->json('data.0'));
    }

    public function test_logs_can_be_filtered_by_user_text_and_store_date(): void
    {
        $staff = $this->createMember($this->business, BusinessRole::Staff);
        // 16.30 UTC 27 Des = 23.30 WIB 27 Des; 17.30 UTC 27 Des = 00.30 WIB 28 Des.
        $this->log($this->business, $staff, 'Mencatat stok keluar Telur', '2026-12-27 16:30:00');
        $this->log($this->business, $staff, 'Mencatat stok masuk Telur', '2026-12-27 17:30:00');
        $this->log($this->business, $this->owner, 'Mengubah produk Telur', '2026-12-28 05:00:00');

        $this->request("/api/v1/activity-logs?user_id={$staff->id}")->assertJsonCount(2, 'data');
        $this->request('/api/v1/activity-logs?search=stok%20masuk')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.description', 'Mencatat stok masuk Telur');
        $this->request('/api/v1/activity-logs?date_from=2026-12-28&date_to=2026-12-28')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.description', 'Mencatat stok masuk Telur');
        $this->request('/api/v1/activity-logs?date_from=2026-12-28&date_to=2026-12-27')
            ->assertUnprocessable()
            ->assertJsonPath('errors.date_to.0', 'Tanggal akhir tidak boleh sebelum tanggal awal.');
    }

    public function test_only_owner_can_view_activity_logs(): void
    {
        foreach ([BusinessRole::Admin, BusinessRole::Staff] as $role) {
            $user = $this->createMember($this->business, $role);
            $this->request('/api/v1/activity-logs', $user)->assertForbidden();
        }
    }

    private function request(string $uri, ?User $user = null): TestResponse
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))->getJson($uri);
    }

    private function log(Business $business, User $user, string $description, string $createdAtUtc): void
    {
        $log = new ActivityLog([
            'user_id' => $user->id,
            'action' => 'test.action',
            'description' => $description,
        ]);
        $log->business_id = $business->id;
        $log->created_at = Carbon::parse($createdAtUtc, 'UTC');
        $log->save();
    }
}
