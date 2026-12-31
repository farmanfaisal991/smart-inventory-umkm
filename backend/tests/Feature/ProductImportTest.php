<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Support\XlsxReader;
use App\Support\XlsxWriter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

/**
 * Impor produk dari Excel (.xlsx) dan CSV (titik koma, BOM, angka 12.500), template impor,
 * kategori baru, stok awal tercatat sebagai riwayat, dan pembatalan seluruh impor jika ada
 * baris yang salah.
 */
class ProductImportTest extends TestCase
{
    use RefreshDatabase;

    private const HEADER = 'sku;nama;kategori;satuan;harga_beli;harga_jual;stok_minimum;stok_awal;deskripsi';

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::factory()->create(['default_minimum_stock' => 4]);
        $this->owner = $this->business->owner;
    }

    public function test_owner_imports_products_with_categories_and_initial_stock(): void
    {
        $sembako = Category::factory()->for($this->business)->create(['name' => 'Sembako']);

        $this->import([
            self::HEADER,
            'brs-5;Beras Ramos 5 kg;sembako;karung;68.000;Rp 75.000;5;20;',
            'MNY-2;Minyak Goreng 2 L;Minuman;pouch;32000;36500,50;;2,5;Kemasan pouch',
            '',
            'GL-1;Gula Pasir 1 kg;;kg;14500;;;;',
        ], withBom: true)
            ->assertCreated()
            ->assertJsonPath('message', '3 produk berhasil diimpor. Kategori baru: Minuman.')
            ->assertJsonPath('data.imported', 3)
            ->assertJsonPath('data.categories_created', ['Minuman']);

        $beras = Product::where('sku', 'BRS-5')->firstOrFail();
        $this->assertSame($this->business->id, $beras->business_id);
        $this->assertSame($sembako->id, $beras->category_id);
        $this->assertSame('68000.00', $beras->purchase_price);
        $this->assertSame('75000.00', $beras->selling_price);
        $this->assertSame('20.00', $beras->current_stock);

        $minyak = Product::where('sku', 'MNY-2')->firstOrFail();
        $this->assertSame('36500.50', $minyak->selling_price);
        $this->assertSame('4.00', $minyak->minimum_stock);
        $this->assertSame('2.50', $minyak->current_stock);
        $this->assertSame('Kemasan pouch', $minyak->description);

        $gula = Product::where('sku', 'GL-1')->firstOrFail();
        $this->assertNull($gula->category_id);
        $this->assertNull($gula->selling_price);
        $this->assertSame('0.00', $gula->current_stock);

        $this->assertDatabaseHas('categories', ['business_id' => $this->business->id, 'name' => 'Minuman']);
        $this->assertDatabaseCount('stock_movements', 2);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $beras->id,
            'type' => 'initial',
            'quantity_change' => 20,
            'stock_after' => 20,
            'created_by' => $this->owner->id,
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'business_id' => $this->business->id,
            'action' => 'product.imported',
        ]);
    }

    public function test_comma_separated_file_with_spaced_headers_is_accepted(): void
    {
        $this->import([
            'SKU,Nama Produk,Satuan,Harga Beli,Kolom Lain',
            'TLR-1,Telur Ayam,kg,"27.500",abaikan',
        ])->assertCreated();

        $this->assertDatabaseHas('products', ['sku' => 'TLR-1', 'name' => 'Telur Ayam', 'purchase_price' => 27500]);
    }

    public function test_any_invalid_row_cancels_the_whole_import(): void
    {
        Product::factory()->for($this->business)->create(['sku' => 'LAMA-1'])->delete();

        $response = $this->import([
            self::HEADER,
            'OK-1;Produk Benar;;pcs;1000;;;5;',
            'OK-2;;;pcs;1000;;;;',
            'OK-1;Produk Kembar;;pcs;1000;;;;',
            'LAMA-1;Produk Arsip;;pcs;1000;;;;',
            'OK-3;Harga Salah;;pcs;seribu;;;-2;',
        ])->assertUnprocessable();

        $this->assertSame([
            'Baris 3: Nama produk wajib diisi.',
            'Baris 4: SKU OK-1 sudah dipakai di baris 2.',
            'Baris 5: SKU sudah dipakai produk lain (termasuk produk yang diarsipkan).',
            'Baris 6: Harga beli harus berupa angka.',
            'Baris 6: Stok awal minimal bernilai 0.',
        ], $response->json('errors.file'));

        $this->assertDatabaseCount('products', 1);
        $this->assertDatabaseCount('stock_movements', 0);
        $this->assertDatabaseCount('categories', 0);
    }

    public function test_missing_required_columns_are_reported(): void
    {
        $this->import([
            'sku;kategori;harga_jual',
            'A-1;Sembako;5000',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.file.0', 'Kolom wajib tidak ditemukan: nama, satuan, harga_beli. Gunakan template dari halaman ini.');
    }

    public function test_file_without_data_rows_is_rejected(): void
    {
        $this->import([self::HEADER, '', ';;;;;;;;'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.file.0', 'File tidak berisi data produk.');
    }

    public function test_excel_file_is_imported_with_exact_numbers(): void
    {
        // SKU barcode yang diketik sebagai angka di Excel tetap menjadi teks yang sama.
        $file = $this->excelFile([
            [8990000000017, 'Teh Botol 350 ml', 'Minuman', 'botol', 3500, 48],
            ['tlr-1', 'Telur Ayam', null, 'kg', 27500.5, 2.5],
        ]);

        $this->importFile($file)
            ->assertCreated()
            ->assertJsonPath('message', '2 produk berhasil diimpor. Kategori baru: Minuman.');

        $this->assertDatabaseHas('products', [
            'business_id' => $this->business->id,
            'sku' => '8990000000017',
            'purchase_price' => 3500,
            'current_stock' => 48,
        ]);
        $this->assertDatabaseHas('products', ['sku' => 'TLR-1', 'purchase_price' => 27500.5, 'current_stock' => 2.5]);
    }

    public function test_excel_numbers_are_not_read_as_thousands(): void
    {
        // 1,255 di sel angka Excel bukan "1.255" ribu seperti ketikan teks, jadi ditolak (desimal > 2).
        $this->importFile($this->excelFile([['A-1', 'Produk', null, 'pcs', 1.255, null]]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.file.0', 'Baris 2: Harga beli maksimal memiliki 2 angka di belakang koma.');
    }

    public function test_template_has_the_import_columns_and_can_be_imported_as_is(): void
    {
        $response = $this->withToken($this->tokenFor($this->owner))
            ->get('/api/v1/products/import/template')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            ->assertDownload('template-impor-produk.xlsx');

        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        file_put_contents($path, $response->getContent());
        $rows = XlsxReader::rows($path);
        unlink($path);

        $this->assertSame(
            ['sku', 'nama', 'kategori', 'satuan', 'harga_beli', 'harga_jual', 'stok_minimum', 'stok_awal', 'deskripsi'],
            $rows[1],
        );
        $this->assertSame('CONTOH-1', $rows[2][0]);

        $this->forgetLogin();
        $this->importFile(UploadedFile::fake()->createWithContent('template.xlsx', $response->getContent()))
            ->assertCreated()
            ->assertJsonPath('data.imported', 2);
    }

    public function test_staff_cannot_download_the_template(): void
    {
        $staff = $this->createMember($this->business, BusinessRole::Staff);

        $this->withToken($this->tokenFor($staff))
            ->getJson('/api/v1/products/import/template')
            ->assertForbidden();
    }

    public function test_unreadable_excel_file_is_rejected(): void
    {
        $this->importFile(UploadedFile::fake()->createWithContent('produk.xlsx', 'bukan file excel'))
            ->assertUnprocessable()
            ->assertJsonPath('errors.file.0', 'File Excel tidak dapat dibaca. Simpan ulang dari Excel sebagai .xlsx lalu coba lagi.');
    }

    public function test_file_must_be_excel_or_csv(): void
    {
        $this->importFile(UploadedFile::fake()->image('produk.png'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['file' => 'File harus berformat Excel (.xlsx) atau CSV (.csv).']);
    }

    public function test_staff_cannot_import(): void
    {
        $staff = $this->createMember($this->business, BusinessRole::Staff);

        $this->import([self::HEADER, 'A-1;Produk;;pcs;1000;;;;'], $staff)->assertForbidden();

        $this->assertDatabaseCount('products', 0);
    }

    public function test_sku_used_by_another_business_is_allowed(): void
    {
        Product::factory()->create(['sku' => 'BRS-5']);

        $this->import([self::HEADER, 'BRS-5;Beras;;karung;68000;;;;'])->assertCreated();

        $this->assertDatabaseHas('products', ['business_id' => $this->business->id, 'sku' => 'BRS-5']);
        $this->assertSame(2, Product::where('sku', 'BRS-5')->count());
    }

    /** @param  list<string>  $lines */
    private function import(array $lines, ?User $user = null, bool $withBom = false)
    {
        $content = ($withBom ? "\xEF\xBB\xBF" : '').implode("\r\n", $lines)."\r\n";

        return $this->importFile(UploadedFile::fake()->createWithContent('produk.csv', $content), $user);
    }

    private function importFile(UploadedFile $file, ?User $user = null)
    {
        return $this->withToken($this->tokenFor($user ?? $this->owner))
            ->post('/api/v1/products/import', ['file' => $file], ['Accept' => 'application/json']);
    }

    /** File Excel dengan kolom sku, nama, kategori, satuan, harga_beli, stok_awal; angka sebagai sel angka. */
    private function excelFile(array $rows): UploadedFile
    {
        $content = XlsxWriter::build('Produk', [
            ['label' => 'sku', 'type' => 'number'],
            ['label' => 'nama'],
            ['label' => 'kategori'],
            ['label' => 'satuan'],
            ['label' => 'harga_beli', 'type' => 'number'],
            ['label' => 'stok_awal', 'type' => 'number'],
        ], $rows);

        return UploadedFile::fake()->createWithContent('produk.xlsx', $content);
    }
}
