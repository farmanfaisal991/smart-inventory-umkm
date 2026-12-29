<?php

namespace App\Http\Resources;

use App\Enums\BusinessRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Anggota toko (BusinessUser beserta user). id adalah id user, dipakai di PUT /users/{id}.
 */
class MemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->user->id,
            'name' => $this->user->name,
            'email' => $this->user->email,
            'role' => [
                'value' => $this->role->value,
                'label' => $this->role->label(),
            ],
            'is_active' => $this->is_active,
            'is_owner' => $this->role === BusinessRole::Owner,
            'joined_at' => $this->joined_at?->toIso8601String(),
            'last_login_at' => $this->user->last_login_at?->toIso8601String(),
        ];
    }
}
