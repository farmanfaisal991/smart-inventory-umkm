<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/**
 * Skenario MT-01–MT-10: isolasi data antar tenant.
 *
 * Memakai route khusus test dengan stack middleware yang sama dengan endpoint
 * produksi (api, auth:sanctum, business).
 */
class TenantIsolationTest extends TestCase
{
    use RefreshDatabase;

    private User $ownerA;

    private Business $businessA;

    private Business $businessB;

    private Product $productA;

    private Product $productB;

    protected function setUp(): void
    {
        parent::setUp();

        Route::middleware(['api', 'auth:sanctum', 'business'])
            ->prefix('api/v1/__test')
            ->group(function () {
                Route::get('/products', fn () => ['data' => Product::query()->pluck('id')]);
                Route::get('/products/{product}', fn (Product $product) => ['data' => ['id' => $product->id]]);
                Route::post('/products', fn (Request $request) => [
                    'data' => Product::create($request->all())->only(['id', 'business_id']),
                ]);
                Route::put('/products/{product}', function (Request $request, Product $product) {
                    $product->update($request->all());

                    return ['data' => $product->only(['id', 'name'])];
                });
            });

        $this->businessA = Business::factory()->create(['name' => 'Toko A']);
        $this->businessB = Business::factory()->create(['name' => 'Toko B']);
        $this->ownerA = $this->businessA->owner;

        // SKU identik lintas tenant harus diperbolehkan.
        $this->productA = Product::factory()->for($this->businessA)->create(['sku' => 'SAMA-001', 'name' => 'Milik A']);
        $this->productB = Product::factory()->for($this->businessB)->create(['sku' => 'SAMA-001', 'name' => 'Milik B']);
    }

    /** MT-01 / MT-02 */
    public function test_list_only_contains_data_of_the_active_business(): void
    {
        $this->withToken($this->tokenFor($this->ownerA))
            ->getJson('/api/v1/__test/products')
            ->assertOk()
            ->assertExactJson(['data' => [$this->productA->id]]);

        $this->forgetLogin();
        $this->withToken($this->tokenFor($this->businessB->owner))
            ->getJson('/api/v1/__test/products')
            ->assertExactJson(['data' => [$this->productB->id]]);
    }

    /** MT-03 — ID milik tenant lain diperlakukan sebagai tidak ditemukan. */
    public function test_cannot_view_other_business_record_by_changing_the_id(): void
    {
        $this->withToken($this->tokenFor($this->ownerA))
            ->getJson("/api/v1/__test/products/{$this->productB->id}")
            ->assertNotFound()
            ->assertJsonPath('message', 'Data atau alamat yang diminta tidak ditemukan.');

        $this->getJson("/api/v1/__test/products/{$this->productA->id}")->assertOk();
    }

    /** MT-04 */
    public function test_cannot_update_other_business_record(): void
    {
        $this->withToken($this->tokenFor($this->ownerA))
            ->putJson("/api/v1/__test/products/{$this->productB->id}", ['name' => 'Diretas'])
            ->assertNotFound();

        $this->assertSame('Milik B', $this->productB->fresh()->name);
    }

    /** MT-05 — business_id dari input diabaikan. */
    public function test_business_id_sent_in_request_is_ignored_on_create(): void
    {
        $response = $this->withToken($this->tokenFor($this->ownerA))
            ->postJson('/api/v1/__test/products', [
                'business_id' => $this->businessB->id,
                'sku' => 'BARU-01',
                'name' => 'Produk Baru',
                'unit' => 'pcs',
                'current_stock' => 999,
            ])
            ->assertOk();

        $this->assertSame($this->businessA->id, $response->json('data.business_id'));
        $this->assertDatabaseHas('products', ['sku' => 'BARU-01', 'business_id' => $this->businessA->id, 'current_stock' => 0]);
    }

    /** Bisnis aktif yang bukan keanggotaan pengguna ditolak. */
    public function test_user_cannot_use_a_business_they_are_not_a_member_of(): void
    {
        $this->ownerA->forceFill(['current_business_id' => $this->businessB->id])->save();

        $this->withToken($this->tokenFor($this->ownerA))
            ->getJson('/api/v1/auth/me')
            ->assertForbidden();
    }

    /**
     * MT-10 — setiap route API non-publik wajib auth:sanctum, dan route data tenant
     * wajib middleware business. Mencegah route baru terlewat dari proteksi.
     */
    public function test_every_api_route_is_protected(): void
    {
        $publicRoutes = [
            'api/v1/health',
            'api/v1/auth/register',
            'api/v1/auth/login',
            'api/v1/auth/forgot-password',
            'api/v1/auth/reset-password',
        ];
        $tokenOnlyRoutes = ['api/v1/auth/logout'];

        foreach (Route::getRoutes() as $route) {
            $uri = $route->uri();

            if (! str_starts_with($uri, 'api/') || str_starts_with($uri, 'api/v1/__test') || in_array($uri, $publicRoutes, true)) {
                continue;
            }

            $middleware = $route->gatherMiddleware();

            $this->assertContains('auth:sanctum', $middleware, "Route {$uri} tidak memakai auth:sanctum");

            if (! in_array($uri, $tokenOnlyRoutes, true)) {
                $this->assertContains('business', $middleware, "Route {$uri} tidak memakai middleware business");
            }
        }
    }
}
