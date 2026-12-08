<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Representasi publik Category.
 *
 * products_count hanya disertakan jika dimuat dengan withCount/loadCount
 * dan tidak menghitung produk yang diarsipkan.
 */
class CategoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'products_count' => $this->whenCounted('products'),
        ];
    }
}
