<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Http\Requests\ProductRequest;
use App\Models\Category;
use App\Models\Product;
use App\Support\CurrentBusiness;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Impor produk dari file CSV (template tersedia di halaman Impor produk).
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

    public function __construct(
        private CurrentBusiness $currentBusiness,
        private StockService $stockService,
    ) {}

    /**
     * @return array{imported: int, categories_created: list<string>}
     *
     * @throws ValidationException file tidak sesuai format atau ada baris yang tidak valid
     */
    public function import(UploadedFile $file): array
    {
        $rows = $this->readRows($file);
        $this->validateRows($rows);

        try {
            return DB::transaction(fn () => $this->save($rows));
        } catch (UniqueConstraintViolationException) {
            // SKU yang sama disimpan request lain setelah validasi selesai.
            throw $this->fileError('Sebagian SKU baru saja dipakai produk lain. Periksa file lalu impor ulang.');
        }
    }

    /**
     * Isi file menjadi [nomor baris => data produk]. Nomor baris sama dengan nomor baris di
     * spreadsheet (judul = baris 1). Pemisah titik koma (Excel bahasa Indonesia) atau koma
     * dikenali dari baris judul; kolom yang tidak dikenal diabaikan.
     *
     * @return array<int, array<string, ?string>>
     */
    private function readRows(UploadedFile $file): array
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

        $header = fgetcsv($handle, null, $delimiter, '"', '') ?: [];
        $fields = array_map(
            fn ($title) => self::COLUMNS[str_replace(' ', '_', Str::lower(trim((string) $title)))] ?? null,
            $header,
        );

        $missing = array_diff_key(self::REQUIRED_COLUMNS, array_flip(array_filter($fields)));

        if ($missing !== []) {
            fclose($handle);

            throw $this->fileError(
                'Kolom wajib tidak ditemukan: '.implode(', ', $missing).'. Gunakan template dari halaman ini.',
            );
        }

        $rows = [];
        $line = 1;

        while (($cells = fgetcsv($handle, null, $delimiter, '"', '')) !== false) {
            $line++;

            if (trim(implode('', array_map('strval', $cells))) === '') {
                continue;
            }

            if (count($rows) === self::MAX_ROWS) {
                fclose($handle);

                throw $this->fileError('Satu file berisi paling banyak '.number_format(self::MAX_ROWS, 0, ',', '.')
                    .' produk. Pecah menjadi beberapa file.');
            }

            $row = [];

            foreach ($fields as $index => $field) {
                if ($field !== null) {
                    $value = trim((string) ($cells[$index] ?? ''));
                    $row[$field] = $value === '' ? null : $value;
                }
            }

            $rows[$line] = $this->normalize($row);
        }

        fclose($handle);

        if ($rows === []) {
            throw $this->fileError('File tidak berisi data produk.');
        }

        return $rows;
    }

    /** SKU disimpan dalam huruf besar (sama dengan form) dan angka diubah ke format database. */
    private function normalize(array $row): array
    {
        if (isset($row['sku'])) {
            $row['sku'] = Str::upper($row['sku']);
        }

        foreach (self::NUMBER_FIELDS as $field) {
            if (isset($row[$field])) {
                $row[$field] = $this->number($row[$field]);
            }
        }

        return $row;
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
