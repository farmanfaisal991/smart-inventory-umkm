<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use App\Support\LikePattern;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['name', 'contact_name', 'phone', 'email', 'address', 'notes'])]
class Supplier extends Model
{
    use BelongsToBusiness, HasFactory, SoftDeletes;

    public function purchaseOrders(): HasMany
    {
        return $this->hasMany(PurchaseOrder::class);
    }

    // Pencarian nama supplier, nama kontak, atau nomor telepon.
    #[Scope]
    protected function search(Builder $query, string $term): void
    {
        $query->whereAny(['name', 'contact_name', 'phone'], 'like', LikePattern::contains($term));
    }
}
