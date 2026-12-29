<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Enums\OpnameStatus;
use App\Exceptions\OpnameException;
use App\Models\Business;
use App\Models\Product;
use App\Models\StockOpname;
use App\Models\StockOpnameItem;
use Brick\Math\BigDecimal;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Stock opname: simpan hasil hitung fisik (draft), lalu sesuaikan stok saat dikonfirmasi.
 *
 * system_stock pada item adalah stok yang dilihat pengguna saat menghitung. Saat konfirmasi,
 * produk dikunci berurutan menurut id dan stoknya dibandingkan lagi; jika sudah berubah
 * (ada transaksi lain di antaranya), penyesuaian ditolak agar selisih tidak salah hitung.
 * Selisih ≠ 0 dicatat sebagai pergerakan "adjustment" melalui StockService.
 */
class StockOpnameService
{
    public function __construct(private readonly StockService $stockService) {}

    /**
     * $items: [['product_id' => int, 'system_stock' => numeric, 'physical_stock' => numeric,
     * 'reason' => ?string], ...]. Jika $complete, stok langsung disesuaikan.
     */
    public function create(Business $business, array $attributes, array $items, bool $complete): StockOpname
    {
        return DB::transaction(function () use ($business, $attributes, $items, $complete) {
            // Nomor urut dibuat bergantian per toko (baris bisnis dikunci).
            Business::query()->lockForUpdate()->findOrFail($business->id);

            $opname = new StockOpname($attributes);
            $opname->forceFill([
                'business_id' => $business->id,
                'opname_number' => $this->nextNumber($business),
                'opname_date' => now($business->timezone)->toDateString(),
                'status' => OpnameStatus::Draft,
                'created_by' => Auth::id(),
            ]);
            $opname->save();

            $this->saveItems($opname, $items);

            return $complete ? $this->completeLocked($opname, $business) : $opname;
        });
    }

    /** Mengubah draft: catatan diperbarui dan seluruh daftar produk diganti. */
    public function update(StockOpname $opname, array $attributes, array $items, bool $complete): StockOpname
    {
        return DB::transaction(function () use ($opname, $attributes, $items, $complete) {
            $locked = $this->lockDraft($opname);

            $locked->fill($attributes)->save();
            $locked->items()->delete();
            $this->saveItems($locked, $items);

            return $complete ? $this->completeLocked($locked, $locked->business) : $locked;
        });
    }

    public function complete(StockOpname $opname): StockOpname
    {
        return DB::transaction(function () use ($opname) {
            $locked = $this->lockDraft($opname);

            return $this->completeLocked($locked, $locked->business);
        });
    }

    /** Draft belum mengubah stok, jadi boleh dihapus. Opname selesai tetap tersimpan. */
    public function delete(StockOpname $opname): void
    {
        DB::transaction(fn () => $this->lockDraft($opname)->delete());
    }

    private function lockDraft(StockOpname $opname): StockOpname
    {
        $locked = StockOpname::query()->lockForUpdate()->findOrFail($opname->id);

        if ($locked->status !== OpnameStatus::Draft) {
            throw OpnameException::notDraft($locked);
        }

        return $locked;
    }

    /** $opname harus sudah dikunci dan berstatus draft. */
    private function completeLocked(StockOpname $opname, Business $business): StockOpname
    {
        $items = $opname->items()->orderBy('product_id')->get();
        $products = $this->lockProducts($items->pluck('product_id')->all());

        $archived = $products->filter(fn (Product $product) => $product->trashed());

        if ($archived->isNotEmpty()) {
            throw OpnameException::archivedProducts($archived->pluck('name')->values()->all());
        }

        $changed = $items->filter(
            fn (StockOpnameItem $item) => ! BigDecimal::of($products[$item->product_id]->current_stock)
                ->isEqualTo($item->system_stock),
        );

        if ($changed->isNotEmpty()) {
            throw OpnameException::stockChanged($changed->map(function (StockOpnameItem $item) use ($products) {
                $product = $products[$item->product_id];

                return "{$product->name} (sistem kini {$product->formattedStock()})";
            })->values()->all());
        }

        $withoutReason = $items->filter(
            fn (StockOpnameItem $item) => ! BigDecimal::of($item->difference)->isZero() && blank($item->reason),
        );

        if ($withoutReason->isNotEmpty()) {
            throw OpnameException::reasonsMissing(
                $withoutReason->map(fn (StockOpnameItem $item) => $products[$item->product_id]->name)->values()->all(),
            );
        }

        $movementDate = now($business->timezone)->toDateString();

        foreach ($items as $item) {
            if (BigDecimal::of($item->difference)->isZero()) {
                continue;
            }

            $this->stockService->record($products[$item->product_id], MovementType::Adjustment, $item->difference, [
                'stock_opname_id' => $opname->id,
                'movement_date' => $movementDate,
                'notes' => $item->reason,
            ]);
        }

        $opname->forceFill([
            'status' => OpnameStatus::Completed,
            'completed_by' => Auth::id(),
            'completed_at' => now(),
        ])->save();

        return $opname;
    }

    /**
     * Mengunci produk berurutan menurut id (termasuk yang diarsipkan) agar stoknya
     * dibandingkan dengan data terbaru.
     *
     * @return Collection<int, Product> diindeks dengan id produk
     */
    private function lockProducts(array $productIds): Collection
    {
        return Product::withTrashed()
            ->whereKey($productIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
    }

    /** Selisih = stok fisik - stok sistem, dihitung di server. */
    private function saveItems(StockOpname $opname, array $items): void
    {
        $opname->items()->createMany(array_map(function (array $item) {
            $system = BigDecimal::of((string) $item['system_stock']);
            $physical = BigDecimal::of((string) $item['physical_stock']);
            $reason = trim((string) ($item['reason'] ?? ''));

            return [
                'product_id' => $item['product_id'],
                'system_stock' => (string) $system->toScale(2),
                'physical_stock' => (string) $physical->toScale(2),
                'difference' => (string) $physical->minus($system)->toScale(2),
                'reason' => $reason === '' ? null : $reason,
            ];
        }, $items));
    }

    /** Nomor berikutnya OPN-YYYYMM-NNNN, urut per toko per bulan menurut zona waktu toko. */
    private function nextNumber(Business $business): string
    {
        $prefix = 'OPN-'.now($business->timezone)->format('Ym').'-';

        $last = StockOpname::query()
            ->where('business_id', $business->id)
            ->where('opname_number', 'like', $prefix.'%')
            ->latest('id')
            ->value('opname_number');

        $sequence = $last ? (int) substr($last, strlen($prefix)) + 1 : 1;

        return $prefix.str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
    }
}
