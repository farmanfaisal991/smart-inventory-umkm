<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * API kategori: hak akses, validasi nama (CAT-02), isolasi tenant,
 * dan aturan hapus kategori yang masih dipakai (CAT-01).
 */
class CategoryTest extends TestCase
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

    public function test_list_contains_only_own_categories_sorted_by_name_with_product_count(): void
    {
        $sembako = Category::factory()->for($this->business)->create(['name' => 'Sembako']);
        Category::factory()->for($this->business)->create(['name' => 'Minuman']);
        Category::factory()->create(['name' => 'Milik Toko Lain']);

        Product::factory()->for($this->business)->count(2)->create(['category_id' => $sembako->id]);
        $archived = Product::factory()->for($this->business)->create(['category_id' => $sembako->id]);
        $archived->delete();

        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/categories')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Minuman')
            ->assertJsonPath('data.0.products_count', 0)
            ->assertJsonPath('data.1.name', 'Sembako')
            ->assertJsonPath('data.1.products_count', 2);
    }

    public function test_staff_can_view_but_cannot_manage_categories(): void
    {
        $category = Category::factory()->for($this->business)->create();
        $token = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($token)->getJson('/api/v1/categories')->assertOk();
        $this->withToken($token)->getJson("/api/v1/categories/{$category->id}")->assertOk();
        $this->withToken($token)->postJson('/api/v1/categories', ['name' => 'Baru'])->assertForbidden();
        $this->withToken($token)->putJson("/api/v1/categories/{$category->id}", ['name' => 'Ubah'])->assertForbidden();
        $this->withToken($token)->deleteJson("/api/v1/categories/{$category->id}")->assertForbidden();

        $this->assertDatabaseCount('categories', 1);
    }

    public function test_admin_can_create_category(): void
    {
        $token = $this->tokenFor($this->createMember($this->business, BusinessRole::Admin));

        $this->withToken($token)
            ->postJson('/api/v1/categories', ['name' => 'Minuman'])
            ->assertCreated();
    }

    public function test_owner_creates_category_in_active_business_and_activity_is_logged(): void
    {
        $otherBusiness = Business::factory()->create();

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/categories', [
                'name' => 'Sembako',
                'description' => 'Bahan pokok harian',
                'business_id' => $otherBusiness->id,
            ])
            ->assertCreated()
            ->assertJsonPath('message', 'Kategori berhasil ditambahkan.')
            ->assertJsonPath('data.name', 'Sembako')
            ->assertJsonPath('data.description', 'Bahan pokok harian')
            ->assertJsonPath('data.products_count', 0);

        $this->assertDatabaseHas('categories', [
            'id' => $response->json('data.id'),
            'business_id' => $this->business->id,
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'business_id' => $this->business->id,
            'action' => 'category.created',
            'subject_id' => $response->json('data.id'),
        ]);
    }

    public function test_name_is_required(): void
    {
        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/categories', ['name' => '   '])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name']);
    }

    /** CAT-02 */
    public function test_name_must_be_unique_within_business_regardless_of_case(): void
    {
        Category::factory()->for($this->business)->create(['name' => 'Sembako']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/categories', ['name' => 'sembako'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name' => 'Kategori dengan nama ini sudah ada.']);
    }

    public function test_same_name_is_allowed_in_another_business(): void
    {
        Category::factory()->create(['name' => 'Sembako']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/categories', ['name' => 'Sembako'])
            ->assertCreated();
    }

    public function test_update_category_while_keeping_its_own_name(): void
    {
        $category = Category::factory()->for($this->business)->create(['name' => 'Sembako']);

        $this->withToken($this->tokenFor($this->owner))
            ->putJson("/api/v1/categories/{$category->id}", [
                'name' => 'Sembako',
                'description' => 'Diperbarui',
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Kategori berhasil diperbarui.')
            ->assertJsonPath('data.description', 'Diperbarui');
    }

    public function test_cannot_access_category_of_another_business(): void
    {
        $foreign = Category::factory()->create(['name' => 'Milik Toko Lain']);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)->getJson("/api/v1/categories/{$foreign->id}")->assertNotFound();
        $this->withToken($token)->putJson("/api/v1/categories/{$foreign->id}", ['name' => 'Diretas'])->assertNotFound();
        $this->withToken($token)->deleteJson("/api/v1/categories/{$foreign->id}")->assertNotFound();

        $this->assertDatabaseHas('categories', ['id' => $foreign->id, 'name' => 'Milik Toko Lain']);
    }

    /** CAT-01 */
    public function test_category_in_use_cannot_be_deleted(): void
    {
        $category = Category::factory()->for($this->business)->create();
        Product::factory()->for($this->business)->count(3)->create(['category_id' => $category->id]);

        $this->withToken($this->tokenFor($this->owner))
            ->deleteJson("/api/v1/categories/{$category->id}")
            ->assertUnprocessable()
            ->assertJsonPath(
                'message',
                'Kategori masih dipakai oleh 3 produk. Pindahkan produk ke kategori lain terlebih dahulu.',
            );

        $this->assertDatabaseHas('categories', ['id' => $category->id]);
    }

    public function test_category_used_by_archived_product_cannot_be_deleted(): void
    {
        $category = Category::factory()->for($this->business)->create();
        Product::factory()->for($this->business)->create(['category_id' => $category->id])->delete();

        $this->withToken($this->tokenFor($this->owner))
            ->deleteJson("/api/v1/categories/{$category->id}")
            ->assertUnprocessable()
            ->assertJsonPath(
                'message',
                'Kategori masih dipakai oleh 1 produk (1 di antaranya diarsipkan). Pindahkan produk ke kategori lain terlebih dahulu.',
            );
    }

    public function test_unused_category_can_be_deleted(): void
    {
        $category = Category::factory()->for($this->business)->create();

        $this->withToken($this->tokenFor($this->owner))
            ->deleteJson("/api/v1/categories/{$category->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Kategori berhasil dihapus.');

        $this->assertDatabaseMissing('categories', ['id' => $category->id]);
        $this->assertDatabaseHas('activity_logs', [
            'business_id' => $this->business->id,
            'action' => 'category.deleted',
            'subject_id' => $category->id,
        ]);
    }
}
