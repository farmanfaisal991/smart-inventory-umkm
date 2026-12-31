<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Http\Requests\ProductRequest;
use App\Models\Category;
use App\Models\Product;
use App\Support\CurrentBusiness;
use App\Support\XlsxReader;
use App\Support\XlsxWriter;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Impor produk dari file Excel (.xlsx) atau CSV, dengan template dari templateFile().
 *
 * Semua baris diperiksa dulu dengan aturan yang sama seperti form tambah produk. Satu baris
 * salah membatalkan seluruh impor; jika semua benar, produk, kategori baru, dan stok awal
 * disimpan dalam satu transaksi. Stok awal dicatat lewat StockService seperti tambah produk.
 */
class ProductImportService
{
    public const MAX_ROWS = 1000;

    private const MAX_ERRORS = 50;

    // Judul kolom di file => field produk. Judul dibandingkan dalam huruf kecil dengan
    // spasi diganti garis bawah, jadi "Harga Beli" dan "harga_beli" sama.
    private const COLUMNS = [
        'sku' => 'sku',
        'nama' => 'name',
        'nama_produk' => 'name',
        'kategori' => 'category',
        'satuan' => 'unit',
        'harga_beli' => 'purchase_price',
        'harga_jual' => 'selling_price',
        'stok_minimum' => 'minimum_stock',
        'stok_awal' => 'initial_stock',
        'deskripsi' => 'description',
    ];

    // Field wajib => judul kolom di template (untuk pesan error).
    private const REQUIRED_COLUMNS = [
        'sku' => 'sku',
        'name' => 'nama',
        'unit' => 'satuan',
        'purchase_price' => 'harga_beli',
    ];

    private const NUMBER_FIELDS = ['purchase_price', 'selling_price', 'minimum_stock', 'initial_stock'];

    // Kolom template berurutan; sku berformat Teks agar nomor barcode tidak menjadi 8,99E+12.
    private const TEMPLATE_COLUMNS = [
        ['label' => 'sku', 'type' => 'code'],
        ['label' => 'nama'],
        ['label' => 'kategori'],
        ['label' => 'satuan'],
        ['label' => 'harga_beli', 'type' => 'number'],
        ['label' => 'harga_jual', 'type' => 'number'],
        ['label' => 'stok_minimum', 'type' => 'number'],
        ['label' => 'stok_awal', 'type' => 'number'],
        ['label' => 'deskripsi'],
    ];

    // Baris contoh di template; diberi tanda agar mudah dikenali jika ikut terimpor.
    private const TEMPLATE_EXAMPLES = [
        ['CONTOH-1', 'Beras Ramos 5 kg (contoh)', 'Sembako', 'karung', 68000, 75000, 5, 20, 'Hapus baris contoh ini'],
        ['CONTOH-2', 'Minyak Goreng 2 L (contoh)', 'Sembako', 'pouch', 32000, 36500, 6, 12, null],
    ];

    public function __construct(
        private CurrentBusiness $currentBusiness,
        private StockService $stockService,
    ) {}

    /** Isi file template impor (.xlsx). */
    public function templateFile(): string
    {
        return XlsxWriter::build('Produk', self::TEMPLATE_COLUMNS, self::TEMPLATE_EXAMPLES, autoFilter: false);
    }

    /**
     * @return array{imported: int, categories_created: list<string>}
     *
     * @throws ValidationException file tidak sesuai format atau ada baris yang tidak valid
     */
    public function import(UploadedFile $file): array
    {
        $records = Str::lower($file->getClientOriginalExtension()) === 'xlsx'
            ? $this->readXlsx($file)
            : $this->readCsv($file);

        $rows = $this->toProductRows($records);
        $this->validateRows($rows);

        try {
            return DB::transaction(fn () => $this->save($rows));
        } catch (UniqueConstraintViolationException) {
            // SKU yang sama disimpan request lain setelah validasi selesai.
            throw $this->fileError('Sebagian SKU baru saja dipakai produk lain. Periksa file lalu impor ulang.');
        }
    }

    /** @return array<int, array<int, string|float>> nomor baris => [indeks kolom => nilai] */
    private function readXlsx(UploadedFile $file): array
    {
        try {
            return XlsxReader::rows($file->getRealPath());
        } catch (RuntimeException) {
            throw $this->fileError('File Excel tidak dapat dibaca. Simpan ulang dari Excel sebagai .xlsx lalu coba lagi.');
        }
    }

    /**
     * Pemisah titik koma (Excel bahasa Indonesia) atau koma dikenali dari baris judul.
     * Nomor baris = nomor rekaman CSV, sama dengan nomor baris di spreadsheet.
     *
     * @return array<int, list<string>>
     */
    private function readCsv(UploadedFile $file): array
    {
        $content = (string) file_get_contents($file->getRealPath());
        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);

        // "CSV (Comma delimited)" dari Excel disimpan dalam Windows-1252, bukan UTF-8.
        if (! mb_check_encoding($content, 'UTF-8')) {
            $content = mb_convert_encoding($content, 'UTF-8', 'Windows-1252');
        }

        $headerLine = strtok($content, "\r\n") ?: '';
        $delimiter = substr_count($headerLine, ',') > substr_count($headerLine, ';') ? ',' : ';';

        $handle = fopen('php://temp', 'r+');
        fwrite($handle, $content);
        rewind($handle);

        $records = [];
        $line = 0;

        while (($cells = fgetcsv($handle, null, $delimiter, '"', '')) !== false) {
            $records[++$line] = array_map('strval', $cells);
        }

        fclose($handle);

        return $records;
    }

    /**
     * Baris pertama berisi judul kolom; kolom yang tidak dikenal diabaikan.
     *
     * @return array<int, array<string, ?string>> nomor baris => data produk
     */
    private function toProductRows(array $records): array
    {
        // array_shift tidak dipakai karena mengubah kunci nomor baris menjadi 0, 1, 2, ...
        $headerLine = array_key_first($records);
        $header = $headerLine === null ? [] : $records[$headerLine];
        unset($records[$headerLine]);
        $fields = [];

        foreach ($header as $index => $title) {
            $key = str_replace(' ', '_', Str::lower(trim((string) $title)));

            if (isset(self::COLUMNS[$key])) {
                $fields[$index] = self::COLUMNS[$key];
            }
        }

        $missing = array_diff_key(self::REQUIRED_COLUMNS, array_flip($fields));

        if ($missing !== []) {
            throw $this->fileError(
                'Kolom wajib tidak ditemukan: '.implode(', ', $missing).'. Gunakan template dari halaman ini.',
            );
        }

        $rows = [];

        foreach ($records as $line => $cells) {
            $row = [];

            foreach ($fields as $index => $field) {
                $row[$field] = $this->cellText($cells[$index] ?? null, $field);
            }

            if (array_filter($row, fn ($value) => $value !== null) === []) {
                continue;
            }

            if (count($rows) === self::MAX_ROWS) {
                throw $this->fileError('Satu file berisi paling banyak '.number_format(self::MAX_ROWS, 0, ',', '.')
                    .' produk. Pecah menjadi beberapa file.');
            }

            $rows[$line] = $row;
        }

        if ($rows === []) {
            throw $this->fileError('File tidak berisi data produk.');
        }

        return $rows;
    }

    /**
     * Nilai sel menjadi teks untuk validasi. Angka dari sel Excel sudah pasti nilainya, jadi
     * langsung ditulis ulang; angka ketikan di CSV dibaca dengan aturan pemisah ribuan/desimal.
     */
    private function cellText(string|float|null $value, string $field): ?string
    {
        if (is_float($value)) {
            return rtrim(rtrim(sprintf('%.10F', $value), '0'), '.');
        }

        $text = trim((string) $value);

        if ($text === '') {
            return null;
        }

        if ($field === 'sku') {
            return Str::upper($text);
        }

        return in_array($field, self::NUMBER_FIELDS, true) ? $this->number($text) : $text;
    }

    /**
     * "12.500" -> "12500", "2,5" -> "2.5", "Rp 1.250,50" -> "1250.50". Titik atau koma yang
     * diikuti tepat 3 angka dianggap pemisah ribuan karena desimal maksimal 2 angka, sama dengan
     * isian angka di frontend. Teks yang bukan angka dikembalikan apa adanya agar ditolak validasi.
     */
    private function number(string $value): string
    {
        $cleaned = preg_replace(['/rp|\s/i', '/[.,]$/'], '', $value);

        if (preg_match('/^\d+([.,]\d+)*$/', $cleaned) !== 1) {
            return $value;
        }

        $groups = preg_split('/[.,]/', $cleaned);
        $decimals = count($groups) > 1 && strlen(end($groups)) <= 2 ? array_pop($groups) : '';
        $thousands = array_slice($groups, 1);

        $validThousands = $thousands === [] || (
            strlen($groups[0]) <= 3
            && ! str_starts_with($groups[0], '0')
            && collect($thousands)->every(fn (string $group) => strlen($group) === 3)
        );

        if (! $validThousands) {
            return $value;
        }

        $integer = implode('', $groups);

        return $decimals !== '' ? "{$integer}.{$decimals}" : $integer;
    }

    /**
     * Semua kesalahan dikumpulkan dulu agar pengguna bisa memperbaiki file sekaligus.
     * Per kolom hanya pesan pertama yang diambil, mis. "seribu" cukup "harus berupa angka".
     */
    private function validateRows(array $rows): void
    {
        $rules = Arr::except(ProductRequest::rulesFor($this->currentBusiness->id()), ['category_id', 'is_active']);
        $rules['category'] = ['nullable', 'string', 'max:100'];
        $attributes = [...ProductRequest::ATTRIBUTES, 'category' => 'kategori'];

        $errors = [];
        $skuLines = [];

        foreach ($rows as $line => $row) {
            $fieldMessages = Validator::make($row, $rules, ProductRequest::MESSAGES, $attributes)->errors()->messages();
            $messages = array_map(fn (array $messages) => $messages[0], array_values($fieldMessages));
            $sku = $row['sku'] ?? null;

            if (is_string($sku) && isset($skuLines[$sku])) {
                $messages[] = "SKU {$sku} sudah dipakai di baris {$skuLines[$sku]}.";
            } elseif (is_string($sku)) {
                $skuLines[$sku] = $line;
            }

            foreach ($messages as $message) {
                $errors[] = "Baris {$line}: {$message}";
            }
        }

        if ($errors === []) {
            return;
        }

        $shown = array_slice($errors, 0, self::MAX_ERRORS);

        if (count($errors) > self::MAX_ERRORS) {
            $shown[] = 'Dan '.(count($errors) - self::MAX_ERRORS).' kesalahan lain.';
        }

        throw ValidationException::withMessages(['file' => $shown]);
    }

    /** Kategori dicocokkan tanpa membedakan huruf besar/kecil; yang belum ada dibuat baru. */
    private function save(array $rows): array
    {
        $defaultMinimum = $this->currentBusiness->business()->default_minimum_stock;
        $categories = Category::query()
            ->pluck('id', 'name')
            ->mapWithKeys(fn ($id, $name) => [Str::lower($name) => $id])
            ->all();
        $createdCategories = [];

        foreach ($rows as $row) {
            $categoryId = null;

            if (isset($row['category'])) {
                $key = Str::lower($row['category']);

                if (! isset($categories[$key])) {
                    $categories[$key] = Category::create(['name' => $row['category']])->id;
                    $createdCategories[] = $row['category'];
                }

                $categoryId = $categories[$key];
            }

            $product = Product::create([
                'sku' => $row['sku'],
                'name' => $row['name'],
                'category_id' => $categoryId,
                'description' => $row['description'] ?? null,
                'unit' => $row['unit'],
                'purchase_price' => $row['purchase_price'],
                'selling_price' => $row['selling_price'] ?? null,
                'minimum_stock' => $row['minimum_stock'] ?? $defaultMinimum,
            ]);

            if (isset($row['initial_stock']) && (float) $row['initial_stock'] > 0) {
                $this->stockService->record($product, MovementType::Initial, $row['initial_stock']);
            }
        }

        return ['imported' => count($rows), 'categories_created' => $createdCategories];
    }

    private function fileError(string $message): ValidationException
    {
        return ValidationException::withMessages(['file' => $message]);
    }
}
