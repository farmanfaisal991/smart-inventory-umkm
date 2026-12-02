<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\Business;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/**
 * Otorisasi per role sesuai config/permissions.php.
 */
class RolePermissionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Route::middleware(['api', 'auth:sanctum', 'business'])
            ->prefix('api/v1/__test')
            ->group(function () {
                Route::get('/manage-products', fn () => ['ok' => true])->middleware('can:products.manage');
                Route::get('/manage-users', fn () => ['ok' => true])->middleware('can:users.manage');
                Route::get('/record-stock', fn () => ['ok' => true])->middleware('can:stock.record');
                Route::get('/cancel-completed-purchase', fn () => ['ok' => true])->middleware('can:purchases.cancel_completed');
            });
    }

    public function test_each_role_only_gets_its_permissions(): void
    {
        $business = Business::factory()->create();

        // [role => [endpoint => status yang diharapkan]]
        $matrix = [
            'owner' => ['manage-products' => 200, 'manage-users' => 200, 'record-stock' => 200, 'cancel-completed-purchase' => 200],
            'admin' => ['manage-products' => 200, 'manage-users' => 403, 'record-stock' => 200, 'cancel-completed-purchase' => 403],
            'staff' => ['manage-products' => 403, 'manage-users' => 403, 'record-stock' => 200, 'cancel-completed-purchase' => 403],
        ];

        foreach ($matrix as $role => $expectations) {
            $user = $role === 'owner'
                ? $business->owner
                : $this->createMember($business, BusinessRole::from($role));
            $token = $this->tokenFor($user);

            foreach ($expectations as $endpoint => $expectedStatus) {
                $this->forgetLogin();
                $this->withToken($token)
                    ->getJson("/api/v1/__test/{$endpoint}")
                    ->assertStatus($expectedStatus);
            }
        }
    }

    public function test_forbidden_response_uses_friendly_message(): void
    {
        $business = Business::factory()->create();
        $staff = $this->createMember($business, BusinessRole::Staff);

        $this->withToken($this->tokenFor($staff))
            ->getJson('/api/v1/__test/manage-products')
            ->assertForbidden()
            ->assertJsonPath('message', 'Anda tidak memiliki izin untuk melakukan tindakan ini.');
    }
}
