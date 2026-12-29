<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * quantity_change positif = stok bertambah, negatif = stok berkurang.
 * Field relasi hanya dikirim jika relasinya sudah di-load.
 */
class StockMovementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => [
                'value' => $this->type->value,
                'label' => $this->type->label(),
            ],
            'reason' => $this->reason === null ? null : [
                'value' => $this->reason,
                'label' => $this->reasonLabel(),
            ],
            'quantity_change' => $this->quantity_change,
            'stock_before' => $this->stock_before,
            'stock_after' => $this->stock_after,
            'movement_date' => $this->movement_date->toDateString(),
            'notes' => $this->notes,
            'reversed_movement_id' => $this->reversed_movement_id,
            'product' => $this->whenLoaded('product', fn ($product) => [
                'id' => $product->id,
                'sku' => $product->sku,
                'name' => $product->name,
                'unit' => $product->unit,
                'current_stock' => $product->current_stock,
                'is_archived' => $product->trashed(),
            ]),
            'created_by' => $this->whenLoaded('creator', fn ($creator) => [
                'id' => $creator->id,
                'name' => $creator->name,
            ]),
            'created_at' => $this->created_at->toIso8601String(),
            'source' => $this->when(
                $this->relationLoaded('purchaseOrder') && $this->relationLoaded('sale'),
                fn () => $this->source(),
            ),
            // Baris pembalikan: transaksi asli yang dibatalkan.
            'reversed_movement' => $this->whenLoaded('reversedMovement', fn ($original) => [
                'id' => $original->id,
                'type' => [
                    'value' => $original->type->value,
                    'label' => $original->type->label(),
                ],
                'movement_date' => $original->movement_date->toDateString(),
            ]),
            // Transaksi yang sudah dibatalkan: alasan, oleh siapa, dan kapan.
            'reversal' => $this->whenLoaded('reversal', fn ($reversal) => [
                'id' => $reversal->id,
                'notes' => $reversal->notes,
                'created_by' => [
                    'id' => $reversal->creator->id,
                    'name' => $reversal->creator->name,
                ],
                'created_at' => $reversal->created_at->toIso8601String(),
            ]),
            'can_reverse' => $this->when(
                $this->relationLoaded('product') && $this->relationLoaded('reversal'),
                fn () => $this->canReverse($request),
            ),
        ];
    }

    // Pembelian, penjualan, atau opname asal; null untuk stok masuk/keluar manual.
    private function source(): ?array
    {
        if ($this->purchaseOrder) {
            return [
                'type' => 'purchase',
                'id' => $this->purchaseOrder->id,
                'number' => $this->purchaseOrder->po_number,
            ];
        }

        if ($this->sale) {
            return [
                'type' => 'sale',
                'id' => $this->sale->id,
                'number' => $this->sale->sale_number,
            ];
        }

        if ($this->relationLoaded('stockOpname') && $this->stockOpname) {
            return [
                'type' => 'opname',
                'id' => $this->stockOpname->id,
                'number' => $this->stockOpname->opname_number,
            ];
        }

        return null;
    }

    // Aturan sama dengan endpoint reverse. Stok minus baru dicek saat pembatalan diproses.
    private function canReverse(Request $request): bool
    {
        return $this->type->isReversibleFromHistory()
            && $this->reversal === null
            && ! $this->product->trashed()
            && $request->user()->can('stock.reverse');
    }
}
