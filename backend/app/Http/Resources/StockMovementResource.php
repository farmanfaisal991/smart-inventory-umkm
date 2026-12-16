<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Representasi publik StockMovement.
 *
 * quantity_change bertanda: positif menambah stok, negatif mengurangi.
 * product dan created_by hanya disertakan jika relasinya sudah di-load.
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
            ]),
            'created_by' => $this->whenLoaded('creator', fn ($creator) => [
                'id' => $creator->id,
                'name' => $creator->name,
            ]),
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
