<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StockOpnameItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'product' => $this->whenLoaded('product', fn ($product) => [
                'id' => $product->id,
                'sku' => $product->sku,
                'name' => $product->name,
                'unit' => $product->unit,
                // Untuk draft: dibandingkan dengan system_stock agar perubahan stok terlihat.
                'current_stock' => $product->current_stock,
                'is_active' => $product->is_active,
                'is_archived' => $product->trashed(),
            ]),
            'system_stock' => $this->system_stock,
            'physical_stock' => $this->physical_stock,
            'difference' => $this->difference,
            'reason' => $this->reason,
        ];
    }
}
