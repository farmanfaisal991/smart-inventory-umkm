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
 * API daftar dan detail produk: isolasi tenant (MT-01, MT-03), pencarian,
 * filter, urutan, pagination (PRD-05), dan visibilitas harga beli per role.
 */
class ProductListTest extends TestCase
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

    /** MT-01 */
    public function test_list_contains_only_own_unarchived_products_with_pagination_meta(): void
    {
        $sembako = Category::factory()->for($this->business)->create(['name' => 'Sembako']);
        Product::factory()->for($this->business)->create(['name' => 'Beras', 'category_id' => $sembako->id]);
        Product::factory()->for($this->business)->create(['name' => 'Gula']);
        Product::factory()->for($this->business)->create(['name' => 'Diarsipkan'])->delete();
        Product::factory()->create(['name' => 'Milik Toko Lain']);

        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/products')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Beras')
            ->assertJsonPath('data.0.category.name', 'Sembako')
            ->assertJsonPath('data.1.name', 'Gula')
            ->assertJsonPath('data.1.category', null)
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.per_page', 15)
            ->assertJsonPath('meta.current_page', 1);
    }

    public function test_search_matches_name_or_sku_case_insensitively(): void
    {
        Product::factory()->for($this->business)->create(['name' => 'Beras Premium 5 kg', 'sku' => 'BRS-5']);
        Product::factory()->for($this->business)->create(['name' => 'Gula Pasir', 'sku' => 'GLP-1']);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->getJson('/api/v1/products?search=beras')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.sku', 'BRS-5');

        $this->withToken($token)
            ->getJson('/api/v1/products?search=glp')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Gula Pasir');
    }

    public function test_sku_filter_matches_the_whole_code_only(): void
    {
        Product::factory()->for($this->business)->create(['name' => 'Teh Botol', 'sku' => '8990000000017']);
        Product::factory()->for($this->business)->create(['name' => 'Beras 5 kg', 'sku' => 'BRS-5']);
        Product::factory()->for($this->business)->create(['name' => 'Beras 50 kg', 'sku' => 'BRS-50']);
        Product::factory()->create(['name' => 'Milik Toko Lain', 'sku' => 'BRS-5']);
        $token = $this->tokenFor($this->owner);

        // Huruf kecil dan spasi dari hasil scan tetap cocok karena SKU disimpan dalam huruf besar.
        $this->withToken($token)
            ->getJson('/api/v1/products?sku='.urlencode(' brs-5 '))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Beras 5 kg');

        $this->withToken($token)
            ->getJson('/api/v1/products?sku=8990000000017')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Teh Botol');

        $this->withToken($token)
            ->getJson('/api/v1/products?sku=BRS')
            ->assertJsonCount(0, 'data');
    }

    public function test_search_treats_like_wildcards_as_plain_characters(): void
    {
        Product::factory()->for($this->business)->create(['name' => 'Voucher Diskon 50%', 'sku' => 'VCR-50']);
        Product::factory()->for($this->business)->create(['name' => 'Beras', 'sku' => 'BRS_5']);
        Product::factory()->for($this->business)->create(['name' => 'Gula', 'sku' => 'GLP-1']);
        $token = $this->tokenFor($this->owner);

        // %25 = karakter "%" pada URL.
        $this->withToken($token)
            ->getJson('/api/v1/products?search=%25')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Voucher Diskon 50%');

        $this->withToken($token)
            ->getJson('/api/v1/products?search=_')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Beras');
    }

    public function test_filter_by_category_and_product_status(): void
    {
        $drinks = Category::factory()->for($this->business)->create(['name' => 'Minuman']);
        Product::factory()->for($this->business)->create(['name' => 'Teh Botol', 'category_id' => $drinks->id]);
        Product::factory()->for($this->business)->create([
            'name' => 'Kopi Sachet',
            'category_id' => $drinks->id,
            'is_active' => false,
        ]);
        Product::factory()->for($this->business)->create(['name' => 'Sabun']);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->getJson("/api/v1/products?category_id={$drinks->id}")
            ->assertJsonCount(2, 'data');

        $this->withToken($token)
            ->getJson("/api/v1/products?category_id={$drinks->id}&status=active")
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Teh Botol');

        $this->withToken($token)
            ->getJson('/api/v1/products?status=inactive')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Kopi Sachet')
            ->assertJsonPath('data.0.is_active', false);
    }

    public function test_stock_status_label_and_filter(): void
    {
        $products = [
            ['A Aman', 20, 5],
            ['B Hampir Habis', 4, 6],
            ['C Tepat Batas Minimum', 5, 5],
            ['D Habis', 0, 3],
            ['E Habis Tanpa Minimum', 0, 0],
        ];

        foreach ($products as [$name, $stock, $minimum]) {
            Product::factory()->for($this->business)->create([
                'name' => $name,
                'current_stock' => $stock,
                'minimum_stock' => $minimum,
            ]);
        }

        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->getJson('/api/v1/products')
            ->assertJsonPath('data.0.stock_status', ['value' => 'available', 'label' => 'Aman'])
            ->assertJsonPath('data.1.stock_status', ['value' => 'low', 'label' => 'Hampir habis'])
            ->assertJsonPath('data.2.stock_status.value', 'low')
            ->assertJsonPath('data.3.stock_status', ['value' => 'out', 'label' => 'Habis'])
            ->assertJsonPath('data.4.stock_status.value', 'out');

        $this->withToken($token)
            ->getJson('/api/v1/products?stock_status=low')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'B Hampir Habis')
            ->assertJsonPath('data.1.name', 'C Tepat Batas Minimum');

        $this->withToken($token)
            ->getJson('/api/v1/products?stock_status=out')
            ->assertJsonCount(2, 'data');

        $this->withToken($token)
            ->getJson('/api/v1/products?stock_status=available')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'A Aman');
    }

    /** PRD-05 */
    public function test_search_category_filter_sort_and_second_page_combined(): void
    {
        $sembako = Category::factory()->for($this->business)->create(['name' => 'Sembako']);

        foreach ([['Beras Pandan', 70000], ['Beras Merah', 55000], ['Beras Ketan', 30000]] as [$name, $price]) {
            Product::factory()->for($this->business)->create([
                'name' => $name,
                'selling_price' => $price,
                'category_id' => $sembako->id,
            ]);
        }

        Product::factory()->for($this->business)->create(['name' => 'Tepung Beras', 'selling_price' => 9000]);
        Product::factory()->for($this->business)->create(['name' => 'Gula', 'category_id' => $sembako->id]);

        $this->withToken($this->tokenFor($this->owner))
            ->getJson("/api/v1/products?search=beras&category_id={$sembako->id}&sort=-selling_price&per_page=2&page=2")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Beras Ketan')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('links.prev', fn (string $url) => str_contains($url, 'search=beras'));
    }

    public function test_purchase_price_is_visible_only_to_roles_with_cost_permission(): void
    {
        $product = Product::factory()->for($this->business)->create([
            'purchase_price' => 68000,
            'selling_price' => 75000,
        ]);

        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/products')
            ->assertJsonPath('data.0.purchase_price', '68000.00')
            ->assertJsonPath('data.0.selling_price', '75000.00');

        $this->forgetLogin();
        $staffToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($staffToken)
            ->getJson('/api/v1/products')
            ->assertOk()
            ->assertJsonMissingPath('data.0.purchase_price')
            ->assertJsonPath('data.0.selling_price', '75000.00');

        $this->withToken($staffToken)
            ->getJson("/api/v1/products/{$product->id}")
            ->assertOk()
            ->assertJsonMissingPath('data.purchase_price');

        // Urutan berdasarkan harga beli juga membocorkan informasi harga.
        $this->withToken($staffToken)
            ->getJson('/api/v1/products?sort=-purchase_price')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sort']);
    }

    public function test_invalid_query_parameters_are_rejected(): void
    {
        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/products?sort=business_id&status=semua&stock_status=hampir&per_page=1000')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sort', 'status', 'stock_status', 'per_page']);
    }

    public function test_detail_returns_product_with_category_and_stock_status(): void
    {
        $sembako = Category::factory()->for($this->business)->create(['name' => 'Sembako']);
        $product = Product::factory()->for($this->business)->create([
            'sku' => 'MYK-2',
            'name' => 'Minyak Goreng 2 L',
            'unit' => 'pouch',
            'category_id' => $sembako->id,
            'current_stock' => 4,
            'minimum_stock' => 6,
        ]);

        $this->withToken($this->tokenFor($this->owner))
            ->getJson("/api/v1/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('data.sku', 'MYK-2')
            ->assertJsonPath('data.unit', 'pouch')
            ->assertJsonPath('data.category.id', $sembako->id)
            ->assertJsonPath('data.current_stock', '4.00')
            ->assertJsonPath('data.minimum_stock', '6.00')
            ->assertJsonPath('data.stock_status.label', 'Hampir habis');
    }

    /** MT-03 */
    public function test_product_of_another_business_or_archived_product_is_not_found(): void
    {
        $foreign = Product::factory()->create();
        $archived = Product::factory()->for($this->business)->create();
        $archived->delete();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->getJson("/api/v1/products/{$foreign->id}")
            ->assertNotFound()
            ->assertJsonPath('message', 'Data atau alamat yang diminta tidak ditemukan.');

        $this->withToken($token)
            ->getJson("/api/v1/products/{$archived->id}")
            ->assertNotFound();
    }
}
