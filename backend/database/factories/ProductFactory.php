<?php

namespace Database\Factories;

use App\Models\Business;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Produk palsu untuk test. current_stock dibiarkan 0 (default database),
 * karena stok hanya boleh bertambah lewat pergerakan stok.
 *
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    public function definition(): array
    {
        $purchasePrice = fake()->numberBetween(1, 200) * 1000;

        return [
            'business_id' => Business::factory(),
            'category_id' => null,
            'sku' => strtoupper(fake()->unique()->bothify('???-####')),
            'name' => ucfirst(fake()->words(3, true)),
            'description' => fake()->optional()->sentence(),
            'unit' => fake()->randomElement(['pcs', 'kg', 'liter', 'pack', 'dus']),
            'purchase_price' => $purchasePrice,
            'selling_price' => $purchasePrice * 1.2,
            'minimum_stock' => 5,
            'is_active' => true,
        ];
    }
}
