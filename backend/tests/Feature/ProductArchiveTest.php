<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use App\Services\StockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * API arsip dan pulihkan produk: arsip menyembunyikan produk tanpa menghapus riwayat
 * stok (PRD-06), produk berstok tidak bisa diarsipkan, hak akses, dan isolasi tenant.
 */
class ProductArchiveTest extends TestCase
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

    /** PRD-06 */
    public function test_archived_product_leaves_active_list_but_keeps_stock_history(): void
    {
        $product = Product::factory()->for($this->business)->create(['name' => 'Air Mineral']);

        // Riwayat: stok awal 5 lalu keluar 5, sehingga stok sekarang 0.
        $stockService = app(StockService::class);
        $stockService->record($product, MovementType::Initial, 5, ['created_by' => $this->owner->id]);
        $stockService->record($product, MovementType::Out, -5, ['created_by' => $this->owner->id]);

        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->deleteJson("/api/v1/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Produk berhasil diarsipkan.');

        $this->assertSoftDeleted($product);
        $this->assertDatabaseCount('stock_movements', 2);
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'product.archived',
            'subject_id' => $product->id,
        ]);

        $this->withToken($token)->getJson('/api/v1/products')->assertJsonCount(0, 'data');
        $this->withToken($token)->getJson("/api/v1/products/{$product->id}")->assertNotFound();
        $this->withToken($token)->putJson("/api/v1/products/{$product->id}", ['name' => 'Ubah'])->assertNotFound();
        $this->withToken($token)
            ->getJson('/api/v1/products?status=archived')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Air Mineral');
    }

    public function test_product_with_remaining_stock_cannot_be_archived(): void
    {
        $product = Product::factory()->for($this->business)->create([
            'unit' => 'kg',
            'current_stock' => 12.5,
        ]);

        $this->withToken($this->tokenFor($this->owner))
            ->deleteJson("/api/v1/products/{$product->id}")
            ->assertUnprocessable()
            ->assertJsonPath(
                'message',
                'Produk masih memiliki stok 12,5 kg. Kosongkan stok melalui stok keluar atau stock opname sebelum mengarsipkan.',
            );

        $this->assertNotSoftDeleted($product);
    }

    public function test_archived_product_can_be_restored(): void
    {
        $product = Product::factory()->for($this->business)->create(['name' => 'Gelang Manik']);
        $product->delete();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson("/api/v1/products/{$product->id}/restore")
            ->assertOk()
            ->assertJsonPath('message', 'Produk berhasil dipulihkan.')
            ->assertJsonPath('data.name', 'Gelang Manik');

        $this->assertNotSoftDeleted($product);
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'product.restored',
            'subject_id' => $product->id,
        ]);
        $this->withToken($token)->getJson('/api/v1/products')->assertJsonCount(1, 'data');
    }

    public function test_restoring_product_that_is_not_archived_is_rejected(): void
    {
        $product = Product::factory()->for($this->business)->create();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/products/{$product->id}/restore")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Produk ini tidak sedang diarsipkan.');
    }

    public function test_staff_can_view_archive_but_cannot_archive_or_restore(): void
    {
        $active = Product::factory()->for($this->business)->create();
        $archived = Product::factory()->for($this->business)->create();
        $archived->delete();
        $token = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($token)->deleteJson("/api/v1/products/{$active->id}")->assertForbidden();
        $this->withToken($token)->postJson("/api/v1/products/{$archived->id}/restore")->assertForbidden();
        $this->withToken($token)->getJson('/api/v1/products?status=archived')->assertJsonCount(1, 'data');

        $this->assertNotSoftDeleted($active);
        $this->assertSoftDeleted($archived);
    }

    /** MT-04 */
    public function test_cannot_archive_or_restore_product_of_another_business(): void
    {
        $foreignActive = Product::factory()->create();
        $foreignArchived = Product::factory()->create();
        $foreignArchived->delete();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)->deleteJson("/api/v1/products/{$foreignActive->id}")->assertNotFound();
        $this->withToken($token)->postJson("/api/v1/products/{$foreignArchived->id}/restore")->assertNotFound();
        $this->withToken($token)->getJson('/api/v1/products?status=archived')->assertJsonCount(0, 'data');

        $this->assertNotSoftDeleted($foreignActive);
        $this->assertSoftDeleted($foreignArchived);
    }
}
