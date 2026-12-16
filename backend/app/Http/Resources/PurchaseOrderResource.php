<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Representasi publik PurchaseOrder.
 *
 * Relasi (supplier, items, pengguna) hanya disertakan jika sudah di-load;
 * supplier bernilai null untuk pembelian tanpa supplier.
 */
class PurchaseOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'po_number' => $this->po_number,
            'purchase_date' => $this->purchase_date->toDateString(),
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
            ],
            'supplier' => $this->whenLoaded('supplier', fn ($supplier) => [
                'id' => $supplier->id,
                'name' => $supplier->name,
                'is_archived' => $supplier->trashed(),
            ]),
            'total_amount' => $this->total_amount,
            'notes' => $this->notes,
            'items_count' => $this->whenCounted('items'),
            'items' => PurchaseOrderItemResource::collection($this->whenLoaded('items')),
            'created_by' => $this->userSummary('creator'),
            'created_at' => $this->created_at->toIso8601String(),
            'completed_by' => $this->userSummary('completer'),
            'completed_at' => $this->completed_at?->toIso8601String(),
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
