<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StockOpnameResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'opname_number' => $this->opname_number,
            'opname_date' => $this->opname_date->toDateString(),
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
            ],
            'notes' => $this->notes,
            'items_count' => $this->whenCounted('items'),
            // Jumlah produk yang stok fisiknya berbeda dari stok sistem.
            'difference_count' => $this->whenCounted('differences'),
            'items' => StockOpnameItemResource::collection($this->whenLoaded('items')),
            'created_by' => $this->userSummary('creator'),
            'created_at' => $this->created_at->toIso8601String(),
            'completed_by' => $this->userSummary('completer'),
            'completed_at' => $this->completed_at?->toIso8601String(),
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
