<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Http\Requests\ProductRequest;
use App\Models\Business;
use App\Models\Category;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

/**
 * API tambah produk: stok awal lewat stock_movements (PRD-01), keunikan SKU
 * (PRD-02, PRD-03), kategori lintas tenant (MT-08), field yang dikendalikan server,
 * hak akses, dan atomisitas transaksi.
 */
class ProductCreateTest extends TestCase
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

    /** PRD-01 */
    public function test_owner_creates_product_with_initial_stock_recorded_as_movement(): void
    {
        // 18.00 UTC = 01.00 WIB keesokan harinya; tanggal stok awal mengikuti zona waktu bisnis.
        $this->travelTo(Carbon::parse('2026-12-10 18:00:00', 'UTC'));
        $sembako = Category::factory()->for($this->business)->create(['name' => 'Sembako']);

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/products', $this->validPayload([
                'sku' => 'brs-10',
                'category_id' => $sembako->id,
                'minimum_stock' => 3,
                'initial_stock' => 20,
            ]))
            ->assertCreated()
            ->assertJsonPath('message', 'Produk berhasil ditambahkan.')
            ->assertJsonPath('data.sku', 'BRS-10')
            ->assertJsonPath('data.category.name', 'Sembako')
            ->assertJsonPath('data.current_stock', '20.00')
            ->assertJsonPath('data.minimum_stock', '3.00')
            ->assertJsonPath('data.stock_status.value', 'available')
            ->assertJsonPath('data.is_active', true);

        $productId = $response->json('data.id');

        $this->assertDatabaseHas('products', [
            'id' => $productId,
            'business_id' => $this->business->id,
            'current_stock' => 20,
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'business_id' => $this->business->id,
            'product_id' => $productId,
            'type' => 'initial',
            'quantity_change' => 20,
            'stock_before' => 0,
            'stock_after' => 20,
            'movement_date' => '2026-12-11',
            'created_by' => $this->owner->id,
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'business_id' => $this->business->id,
            'action' => 'product.created',
            'subject_id' => $productId,
        ]);
    }

    public function test_admin_can_create_product_but_staff_cannot(): void
    {
        $adminToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Admin));

        $this->withToken($adminToken)
            ->postJson('/api/v1/products', $this->validPayload(['sku' => 'ADM-1']))
            ->assertCreated();

        $this->forgetLogin();
        $staffToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($staffToken)
            ->postJson('/api/v1/products', $this->validPayload(['sku' => 'STF-1']))
            ->assertForbidden();

        $this->assertDatabaseMissing('products', ['sku' => 'STF-1']);
    }

    public function test_zero_initial_stock_records_no_movement_and_minimum_stock_uses_business_default(): void
    {
        $this->business->update(['default_minimum_stock' => 7]);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/products', $this->validPayload(['initial_stock' => 0]))
            ->assertCreated()
            ->assertJsonPath('data.current_stock', '0.00')
            ->assertJsonPath('data.minimum_stock', '7.00')
            ->assertJsonPath('data.stock_status.value', 'out');

        $this->assertDatabaseCount('stock_movements', 0);
    }

    /** PRD-02 */
    public function test_sku_must_be_unique_within_business_including_archived_products(): void
    {
        Product::factory()->for($this->business)->create(['sku' => 'BRS-5']);
        Product::factory()->for($this->business)->create(['sku' => 'LAMA-1'])->delete();
        $token = $this->tokenFor($this->owner);

        // Huruf kecil tetap dianggap sama karena SKU disimpan dalam huruf besar.
        $this->withToken($token)
            ->postJson('/api/v1/products', $this->validPayload(['sku' => 'brs-5']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sku' => ProductRequest::SKU_TAKEN_MESSAGE]);

        $this->withToken($token)
            ->postJson('/api/v1/products', $this->validPayload(['sku' => 'LAMA-1']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sku']);

        $this->assertDatabaseCount('products', 2);
    }

    /** PRD-03 */
    public function test_same_sku_is_allowed_in_another_business(): void
    {
        Product::factory()->create(['sku' => 'BRS-5']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/products', $this->validPayload(['sku' => 'BRS-5']))
            ->assertCreated();
    }

    /** MT-08 */
    public function test_category_of_another_business_is_rejected(): void
    {
        $foreignCategory = Category::factory()->create();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/products', $this->validPayload(['category_id' => $foreignCategory->id]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['category_id' => 'Kategori yang dipilih tidak ditemukan.']);

        $this->assertDatabaseCount('products', 0);
    }

    public function test_business_id_and_current_stock_sent_in_request_are_ignored(): void
    {
        $otherBusiness = Business::factory()->create();

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/products', $this->validPayload([
                'business_id' => $otherBusiness->id,
                'current_stock' => 999,
                'initial_stock' => 5,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.current_stock', '5.00');

        $this->assertDatabaseHas('products', [
            'id' => $response->json('data.id'),
            'business_id' => $this->business->id,
            'current_stock' => 5,
        ]);
    }

    public function test_invalid_input_is_rejected_with_field_errors(): void
    {
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson('/api/v1/products', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sku', 'name', 'unit', 'purchase_price']);

        $this->withToken($token)
            ->postJson('/api/v1/products', $this->validPayload([
                'sku' => 'BRS 5!',
                'purchase_price' => -1,
                'selling_price' => '12.345',
                'initial_stock' => -3,
                'is_active' => 'ya',
            ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'sku',
                'purchase_price',
                'selling_price' => 'Harga jual maksimal memiliki 2 angka di belakang koma.',
                'initial_stock',
                'is_active',
            ]);

        $this->assertDatabaseCount('products', 0);
    }

    public function test_product_is_not_saved_when_recording_initial_stock_fails(): void
    {
        // Simulasi gangguan saat baris stock_movements disimpan.
        StockMovement::creating(fn () => throw new RuntimeException('Gagal mencatat stok.'));
        $this->withoutExceptionHandling();

        $this->assertThrows(
            fn () => $this->withToken($this->tokenFor($this->owner))
                ->postJson('/api/v1/products', $this->validPayload(['initial_stock' => 10])),
            RuntimeException::class,
        );

        $this->assertDatabaseCount('products', 0);
        $this->assertDatabaseCount('stock_movements', 0);
    }

    public function test_duplicate_sku_saved_concurrently_returns_validation_error(): void
    {
        // Simulasi request lain yang menyimpan SKU sama tepat setelah validasi request ini lolos.
        Product::creating(function () {
            DB::table('products')->insert([
                'business_id' => $this->business->id,
                'sku' => 'BRS-5',
                'name' => 'Disimpan request lain',
                'unit' => 'pcs',
            ]);
        });

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/products', $this->validPayload(['sku' => 'BRS-5']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sku' => ProductRequest::SKU_TAKEN_MESSAGE]);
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
