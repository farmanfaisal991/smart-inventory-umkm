<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Http\Requests\ProductRequest;
use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * API ubah produk: stok tidak ikut berubah (PRD-04), keunikan SKU, isolasi tenant
 * (MT-04, MT-08), hak akses, dan jejak audit perubahan.
 */
class ProductUpdateTest extends TestCase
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

    /** PRD-04 */
    public function test_owner_updates_product_while_stock_and_business_stay_unchanged(): void
    {
        $otherBusiness = Business::factory()->create();
        $minuman = Category::factory()->for($this->business)->create(['name' => 'Minuman']);
        $product = Product::factory()->for($this->business)->create([
            'sku' => 'TEH-350',
            'purchase_price' => 3500,
            'current_stock' => 48,
        ]);

        $this->withToken($this->tokenFor($this->owner))
            ->putJson("/api/v1/products/{$product->id}", $this->validPayload([
                'sku' => 'teh-350',
                'name' => 'Teh Botol 350 ml',
                'category_id' => $minuman->id,
                'purchase_price' => 4000,
                'current_stock' => 999,
                'business_id' => $otherBusiness->id,
            ]))
            ->assertOk()
            ->assertJsonPath('message', 'Produk berhasil diperbarui.')
            ->assertJsonPath('data.sku', 'TEH-350')
            ->assertJsonPath('data.name', 'Teh Botol 350 ml')
            ->assertJsonPath('data.category.name', 'Minuman')
            ->assertJsonPath('data.purchase_price', '4000.00')
            ->assertJsonPath('data.current_stock', '48.00');

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'business_id' => $this->business->id,
            'current_stock' => 48,
        ]);

        // Jejak audit hanya memuat field yang benar-benar berubah.
        $log = ActivityLog::query()->where('action', 'product.updated')->sole();
        $this->assertSame('3500.00', $log->properties['before']['purchase_price']);
        $this->assertSame('4000.00', $log->properties['after']['purchase_price']);
        $this->assertArrayNotHasKey('sku', $log->properties['after']);
        $this->assertArrayNotHasKey('current_stock', $log->properties['after']);
    }

    public function test_sku_cannot_take_another_products_sku_including_archived(): void
    {
        $product = Product::factory()->for($this->business)->create(['sku' => 'BRS-5']);
        Product::factory()->for($this->business)->create(['sku' => 'GLP-1']);
        Product::factory()->for($this->business)->create(['sku' => 'LAMA-1'])->delete();
        $token = $this->tokenFor($this->owner);

        foreach (['glp-1', 'LAMA-1'] as $takenSku) {
            $this->withToken($token)
                ->putJson("/api/v1/products/{$product->id}", $this->validPayload(['sku' => $takenSku]))
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['sku' => ProductRequest::SKU_TAKEN_MESSAGE]);
        }

        $this->assertSame('BRS-5', $product->fresh()->sku);
    }

    public function test_cleared_minimum_stock_falls_back_to_business_default(): void
    {
        $this->business->update(['default_minimum_stock' => 7]);
        $product = Product::factory()->for($this->business)->create(['minimum_stock' => 3]);

        $this->withToken($this->tokenFor($this->owner))
            ->putJson("/api/v1/products/{$product->id}", $this->validPayload(['minimum_stock' => null]))
            ->assertOk()
            ->assertJsonPath('data.minimum_stock', '7.00');
    }

    public function test_admin_can_update_product_but_staff_cannot(): void
    {
        $product = Product::factory()->for($this->business)->create();
        $adminToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Admin));

        $this->withToken($adminToken)
            ->putJson("/api/v1/products/{$product->id}", $this->validPayload(['name' => 'Diubah Admin']))
            ->assertOk();

        $this->forgetLogin();
        $staffToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($staffToken)
            ->putJson("/api/v1/products/{$product->id}", $this->validPayload(['name' => 'Diubah Staf']))
            ->assertForbidden();

        $this->assertSame('Diubah Admin', $product->fresh()->name);
    }

    /** MT-04, MT-08 */
    public function test_cannot_update_foreign_product_or_assign_foreign_category(): void
    {
        $foreignProduct = Product::factory()->create(['name' => 'Milik Toko Lain']);
        $foreignCategory = Category::factory()->create();
        $product = Product::factory()->for($this->business)->create();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->putJson("/api/v1/products/{$foreignProduct->id}", $this->validPayload(['name' => 'Diretas']))
            ->assertNotFound();

        $this->withToken($token)
            ->putJson("/api/v1/products/{$product->id}", $this->validPayload(['category_id' => $foreignCategory->id]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['category_id' => 'Kategori yang dipilih tidak ditemukan.']);

        $this->assertSame('Milik Toko Lain', $foreignProduct->fresh()->name);
    }

    public function test_duplicate_sku_saved_concurrently_returns_validation_error(): void
    {
        $product = Product::factory()->for($this->business)->create(['sku' => 'LAMA-1']);

        // Simulasi request lain yang menyimpan SKU sama tepat setelah validasi request ini lolos.
        Product::updating(function () {
            DB::table('products')->insert([
                'business_id' => $this->business->id,
                'sku' => 'BARU-1',
                'name' => 'Disimpan request lain',
                'unit' => 'pcs',
            ]);
        });

        $this->withToken($this->tokenFor($this->owner))
            ->putJson("/api/v1/products/{$product->id}", $this->validPayload(['sku' => 'BARU-1']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sku' => ProductRequest::SKU_TAKEN_MESSAGE]);

        $this->assertSame('LAMA-1', $product->fresh()->sku);
    }

    /** Data produk valid minimal; $overrides menimpa atau menambah field. */
    private function validPayload(array $overrides = []): array
    {
        return [
            'sku' => 'PRD-1',
            'name' => 'Produk Uji',
            'unit' => 'pcs',
            'purchase_price' => 10000,
            ...$overrides,
        ];
    }
}
