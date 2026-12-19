<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MovementType;
use App\Enums\StockInReason;
use App\Enums\StockOutReason;
use App\Http\Controllers\Controller;
use App\Http\Requests\StockMovementRequest;
use App\Http\Resources\StockMovementResource;
use App\Models\Product;
use App\Models\StockMovement;
use App\Services\ActivityLogger;
use App\Services\StockService;
use Brick\Math\BigDecimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Stok masuk, stok keluar, dan pembatalan (pembalikan) transaksi stok.
 *
 * Semua perubahan stok melewati StockService. Pergerakan milik bisnis lain
 * menghasilkan 404 melalui route model binding (BelongsToBusiness).
 */
class StockMovementController extends Controller
{
    // Jenis yang dapat dibatalkan di sini. Pembelian, penjualan, dan stock opname memiliki alur
    // pembatalan sendiri.
    private const REVERSIBLE_TYPES = [MovementType::Initial, MovementType::In, MovementType::Out];

    /**
     * GET /api/v1/stock-reasons
     *
     * Pilihan alasan untuk form stok masuk dan stok keluar.
     */
    public function reasons(): JsonResponse
    {
        return response()->json([
            'data' => [
                'in' => $this->options(StockInReason::cases()),
                'out' => $this->options(StockOutReason::cases()),
            ],
        ]);
    }

    /**
     * POST /api/v1/stock-movements
     *
     * Kiriman ulang dengan idempotency_key yang sama mendapat transaksi yang sudah ada
     * (status 200) tanpa mengubah stok lagi.
     */
    public function store(StockMovementRequest $request, StockService $stockService): JsonResponse
    {
        $data = $request->safe();
        $type = $data->enum('type', MovementType::class);
        $product = Product::findOrFail($data->integer('product_id'));
        $quantity = (string) $data->input('quantity');

        // Stok keluar disimpan sebagai perubahan negatif.
        $change = $type === MovementType::Out
            ? (string) BigDecimal::of($quantity)->negated()
            : $quantity;

        $movement = $stockService->record($product, $type, $change, [
            'reason' => $data->input('reason'),
            'notes' => $data->input('notes'),
            'movement_date' => $data->input('movement_date'),
            'idempotency_key' => $data->input('idempotency_key'),
        ]);

        $movement->load(['product', 'creator']);

        if (! $movement->wasRecentlyCreated) {
            return response()->json([
                'message' => 'Transaksi ini sudah tercatat sebelumnya. Stok tidak diubah lagi.',
                'data' => new StockMovementResource($movement),
            ]);
        }

        ActivityLogger::log(
            "stock.{$type->value}",
            'Mencatat ' . lcfirst($type->label()) . " {$product->name} sebanyak {$product->formatQuantity($quantity)}",
            $movement,
        );

        return response()->json([
            'message' => "{$type->label()} berhasil dicatat.",
            'data' => new StockMovementResource($movement),
        ], 201);
    }

    /**
     * POST /api/v1/stock-movements/{movement}/reverse
     *
     * Membatalkan stok awal, stok masuk, atau stok keluar dengan pergerakan "reversal"
     * yang jumlahnya berlawanan. Transaksi asli tetap tersimpan sebagai jejak audit.
     */
    public function reverse(Request $request, StockMovement $movement, StockService $stockService): JsonResponse
    {
        $data = $request->validate(
            ['notes' => ['required', 'string', 'max:255']],
            [],
            ['notes' => 'alasan pembatalan'],
        );

        if (! in_array($movement->type, self::REVERSIBLE_TYPES, true)) {
            return response()->json([
                'message' => "Transaksi {$movement->type->label()} tidak dapat dibatalkan dari riwayat stok.",
            ], 422);
        }

        $product = $movement->product;

        if ($product->trashed()) {
            return response()->json([
                'message' => "Produk {$product->name} sudah diarsipkan. Pulihkan produk terlebih dahulu.",
            ], 422);
        }

        $reversal = $stockService->reverse($movement, ['notes' => $data['notes']]);

        ActivityLogger::log(
            'stock.reversed',
            'Membatalkan ' . lcfirst($movement->type->label())
                . " {$product->name} sebanyak {$product->formatQuantity($movement->quantity_change)}",
            $reversal,
        );

        return response()->json([
            'message' => 'Transaksi berhasil dibatalkan.',
            'data' => new StockMovementResource($reversal->load(['product', 'creator'])),
        ], 201);
    }

    /** Kasus enum menjadi [{ value, label }] untuk pilihan di form. */
    private function options(array $cases): array
    {
        return array_map(
            fn($case) => ['value' => $case->value, 'label' => $case->label()],
            $cases,
        );
    }
}
