<?php

namespace Database\Factories;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Pabrik data bisnis palsu untuk automated test.
 * Setiap bisnis yang dibuat otomatis mendaftarkan owner-nya sebagai anggota role owner.
 *
 * @extends Factory<Business>
 */
class BusinessFactory extends Factory
{
    public function definition(): array
    {
        return [
            'owner_id' => User::factory(),
            'name' => fake()->company(),
            'phone' => fake()->numerify('08##########'),
            'email' => fake()->unique()->companyEmail(),
            'address' => fake()->address(),
        ];
    }

    public function configure(): static
    {
        return $this->afterCreating(function (Business $business) {
            $business->users()->attach($business->owner_id, [
                'role' => BusinessRole::Owner->value,
                'is_active' => true,
                'joined_at' => now(),
            ]);

            $business->owner->forceFill(['current_business_id' => $business->id])->save();
        });
    }
}
