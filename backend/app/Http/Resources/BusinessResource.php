<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * Representasi publik Business.
 */
class BusinessResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'logo_url' => $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null,
            'timezone' => $this->timezone,
            'currency' => $this->currency,
            'default_minimum_stock' => $this->default_minimum_stock,
        ];
    }
}
