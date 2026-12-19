<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Satu baris barang dalam nota. Produk yang sudah diarsipkan tetap ditampilkan.
 * unit_cost (harga beli saat transaksi) hanya untuk role dengan izin products.view_cost.
 */
class SaleItemResource extends JsonResource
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
                'is_archived' => $product->trashed(),
            ]),
            'quantity' => $this->quantity,
            'unit_price' => $this->unit_price,
            'unit_cost' => $this->when($request->user()->can('products.view_cost'), $this->unit_cost),
            'subtotal' => $this->subtotal,
        ];
    }
}
