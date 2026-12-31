<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Representasi publik Sale.
 *
 * Relasi (items, pengguna) hanya disertakan jika sudah di-load. estimated_profit hanya untuk
 * role dengan izin products.view_cost dan hanya pada detail (items sudah di-load).
 */
class SaleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sale_number' => $this->sale_number,
            'sale_date' => $this->sale_date->toDateString(),
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
            ],
            'customer_name' => $this->customer_name,
            'payment_method' => [
                'value' => $this->payment_method->value,
                'label' => $this->payment_method->label(),
            ],
            'customer' => $this->whenLoaded('customer', fn ($customer) => [
                'id' => $customer->id,
                'name' => $customer->name,
                'is_archived' => $customer->trashed(),
            ]),
            'total_amount' => $this->total_amount,
            'estimated_profit' => $this->when(
                $this->relationLoaded('items') && $request->user()->can('products.view_cost'),
                fn () => $this->estimatedProfit(),
            ),
            'notes' => $this->notes,
            'items_count' => $this->whenCounted('items'),
            'items' => SaleItemResource::collection($this->whenLoaded('items')),
            'created_by' => $this->userSummary('creator'),
            'created_at' => $this->created_at->toIso8601String(),
            'cancelled_by' => $this->userSummary('canceller'),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
        ];
    }

    /** { id, name } pengguna pada relasi $relation, null jika kosong. */
    private function userSummary(string $relation): mixed
    {
        return $this->whenLoaded($relation, fn ($user) => [
            'id' => $user->id,
            'name' => $user->name,
        ]);
    }
}
