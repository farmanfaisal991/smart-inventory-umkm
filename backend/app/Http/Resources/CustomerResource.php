<?php

namespace App\Http\Resources;

use Brick\Math\BigDecimal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Representasi publik Customer. kasbon_total, paid_total, dan balance (sisa kasbon) hanya ada
 * jika query memakai scope withBalance(). Angka uang dikirim sebagai string 2 desimal.
 */
class CustomerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'address' => $this->address,
            'credit_limit' => $this->credit_limit,
            'notes' => $this->notes,
            'kasbon_total' => $this->money('kasbon_total'),
            'paid_total' => $this->money('paid_total'),
            'balance' => $this->money('balance'),
            'is_archived' => $this->trashed(),
        ];
    }

    private function money(string $attribute): mixed
    {
        return $this->when(
            array_key_exists($attribute, $this->resource->getAttributes()),
            fn () => (string) BigDecimal::of((string) $this->resource->getAttribute($attribute))->toScale(2),
        );
    }
}
