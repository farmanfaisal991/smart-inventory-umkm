<?php

namespace App\Http\Resources;

use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * Representasi publik Product.
 *
 * purchase_price hanya disertakan untuk role dengan izin products.view_cost.
 * Angka desimal dikirim sebagai string (mis. "12.50") agar presisinya tidak berubah.
 */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $stockStatus = $this->stockStatus();

        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');

        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'name' => $this->name,
            'description' => $this->description,
            'unit' => $this->unit,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'purchase_price' => $this->when(
                $request->user()->can('products.view_cost'),
                $this->purchase_price,
            ),
            'selling_price' => $this->selling_price,
            'current_stock' => $this->current_stock,
            'minimum_stock' => $this->minimum_stock,
            'stock_status' => [
                'value' => $stockStatus->value,
                'label' => $stockStatus->label(),
            ],
            'image_url' => $this->image_path ? $publicDisk->url($this->image_path) : null,
            'is_active' => $this->is_active,
        ];
    }
}
