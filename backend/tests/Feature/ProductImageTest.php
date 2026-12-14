<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * API gambar produk: unggah, ganti, hapus, validasi jenis dan ukuran file (PRD-07),
 * hak akses, dan isolasi tenant.
 *
 * Gambar uji dibuat sebagai PNG karena ekstensi GD pada PHP lokal tidak mendukung JPEG.
 */
class ProductImageTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    /** Disk palsu hasil Storage::fake(); bertipe FilesystemAdapter agar method assert dikenali editor. */
    private FilesystemAdapter $disk;

    protected function setUp(): void
    {
        parent::setUp();

        $this->disk = Storage::fake('public');
        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    public function test_owner_can_upload_product_image(): void
    {
        $product = Product::factory()->for($this->business)->create();

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/products/{$product->id}/image", [
                'image' => UploadedFile::fake()->image('beras.png', 800, 600),
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Gambar produk berhasil disimpan.');

        $path = $product->fresh()->image_path;

        $this->assertStringStartsWith("products/{$this->business->id}/", $path);
        $this->disk->assertExists($path);
        $this->assertSame($this->disk->url($path), $response->json('data.image_url'));
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'product.image_updated',
            'subject_id' => $product->id,
        ]);
    }

    public function test_accepts_jpg_and_webp_images(): void
    {
        $product = Product::factory()->for($this->business)->create();
        $token = $this->tokenFor($this->owner);

        foreach (['foto.jpg' => 'image/jpeg', 'foto.webp' => 'image/webp'] as $name => $mimeType) {
            $this->withToken($token)
                ->postJson("/api/v1/products/{$product->id}/image", [
                    'image' => UploadedFile::fake()->create($name, 100, $mimeType),
                ])
                ->assertOk();
        }

        $this->assertStringEndsWith('.webp', $product->fresh()->image_path);
    }

    public function test_new_image_replaces_and_deletes_old_file(): void
    {
        $product = Product::factory()->for($this->business)->create();
        $token = $this->tokenFor($this->owner);
        $url = "/api/v1/products/{$product->id}/image";

        $this->withToken($token)->postJson($url, ['image' => UploadedFile::fake()->image('lama.png')])->assertOk();
        $oldPath = $product->fresh()->image_path;

        $this->withToken($token)->postJson($url, ['image' => UploadedFile::fake()->image('baru.png')])->assertOk();
        $newPath = $product->fresh()->image_path;

        $this->assertNotSame($oldPath, $newPath);
        $this->disk->assertMissing($oldPath);
        $this->disk->assertExists($newPath);
    }

    /** PRD-07 */
    public function test_rejects_file_that_is_not_an_allowed_image_or_larger_than_2_mb(): void
    {
        $product = Product::factory()->for($this->business)->create();
        $token = $this->tokenFor($this->owner);
        $url = "/api/v1/products/{$product->id}/image";

        $notAllowed = [
            UploadedFile::fake()->create('nota.pdf', 100, 'application/pdf'),
            UploadedFile::fake()->create('logo.svg', 10, 'image/svg+xml'),
        ];

        foreach ($notAllowed as $file) {
            $this->withToken($token)
                ->postJson($url, ['image' => $file])
                ->assertUnprocessable()
                ->assertJsonValidationErrors('image');
        }

        $this->withToken($token)
            ->postJson($url, ['image' => UploadedFile::fake()->image('besar.png')->size(2049)])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image' => 'Ukuran gambar maksimal 2 MB.']);

        $this->withToken($token)->postJson($url, [])->assertJsonValidationErrors('image');

        $this->assertNull($product->fresh()->image_path);
        $this->assertSame([], $this->disk->allFiles());
    }

    public function test_owner_can_delete_product_image(): void
    {
        $product = Product::factory()->for($this->business)->create();
        $token = $this->tokenFor($this->owner);
        $url = "/api/v1/products/{$product->id}/image";

        $this->withToken($token)->postJson($url, ['image' => UploadedFile::fake()->image('beras.png')])->assertOk();
        $path = $product->fresh()->image_path;

        $this->withToken($token)
            ->deleteJson($url)
            ->assertOk()
            ->assertJsonPath('message', 'Gambar produk berhasil dihapus.')
            ->assertJsonPath('data.image_url', null);

        $this->assertNull($product->fresh()->image_path);
        $this->disk->assertMissing($path);
        $this->assertDatabaseHas('activity_logs', [
            'action' => 'product.image_deleted',
            'subject_id' => $product->id,
        ]);

        // Produk yang sudah tidak punya gambar ditolak.
        $this->withToken($token)
            ->deleteJson($url)
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Produk ini belum memiliki gambar.');
    }

    public function test_staff_cannot_upload_or_delete_image(): void
    {
        $product = Product::factory()->for($this->business)->create(['image_path' => 'products/lama.jpg']);
        $token = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));
        $url = "/api/v1/products/{$product->id}/image";

        $this->withToken($token)
            ->postJson($url, ['image' => UploadedFile::fake()->image('beras.png')])
            ->assertForbidden();
        $this->withToken($token)->deleteJson($url)->assertForbidden();

        $this->assertSame('products/lama.jpg', $product->fresh()->image_path);
        $this->assertSame([], $this->disk->allFiles());
    }

    /** MT-04 */
    public function test_cannot_change_image_of_another_business_or_archived_product(): void
    {
        $foreign = Product::factory()->create();
        $archived = Product::factory()->for($this->business)->create();
        $archived->delete();
        $token = $this->tokenFor($this->owner);

        foreach ([$foreign, $archived] as $product) {
            $url = "/api/v1/products/{$product->id}/image";

            $this->withToken($token)
                ->postJson($url, ['image' => UploadedFile::fake()->image('beras.png')])
                ->assertNotFound();
            $this->withToken($token)->deleteJson($url)->assertNotFound();
        }

        $this->assertSame([], $this->disk->allFiles());
    }
}
