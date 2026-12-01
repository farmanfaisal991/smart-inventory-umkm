<?php

namespace Database\Seeders;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Data demo: 2 UMKM yang terpisah, masing-masing dengan owner, admin, staff,
 * kategori, supplier, dan produk berstok awal.
 *
 * Semua akun demo memakai password: password
 * HANYA untuk pengembangan lokal. Seeder ini menolak berjalan di production.
 */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command->warn('DemoSeeder dilewati: tidak boleh dijalankan di production.');

            return;
        }

        $this->seedBusiness([
            'business' => [
                'name' => 'Toko Sembako Berkah',
                'phone' => '081200000001',
                'email' => 'halo@berkah.test',
                'address' => 'Jl. Pasar Baru No. 12, Bandung',
            ],
            'members' => [
                ['Budi Santoso', 'owner@berkah.test', BusinessRole::Owner],
                ['Ani Lestari', 'admin@berkah.test', BusinessRole::Admin],
                ['Dedi Kurniawan', 'staff@berkah.test', BusinessRole::Staff],
            ],
            'categories' => ['Sembako', 'Minuman', 'Kebutuhan Rumah'],
            'suppliers' => [
                ['CV Sumber Pangan', 'Hendra', '081300000001'],
                ['PT Segar Minuman', 'Rina', '081300000002'],
            ],
            // [kategori, sku, nama, satuan, harga beli, harga jual, stok minimum, stok awal]
            'products' => [
                ['Sembako', 'BRS-5', 'Beras Premium 5 kg', 'karung', 68000, 75000, 5, 20],
                ['Sembako', 'GLP-1', 'Gula Pasir 1 kg', 'kg', 15500, 17500, 10, 40],
                ['Sembako', 'MYK-2', 'Minyak Goreng 2 L', 'pouch', 33000, 36000, 6, 4],      // hampir habis
                ['Sembako', 'TLR-1', 'Telur Ayam', 'kg', 27000, 30000, 5, 12.5],            // desimal
                ['Minuman', 'AQU-600', 'Air Mineral 600 ml (dus)', 'dus', 42000, 48000, 3, 0], // habis
                ['Minuman', 'TEH-350', 'Teh Botol 350 ml', 'pcs', 3500, 5000, 24, 48],
                ['Kebutuhan Rumah', 'SBN-800', 'Sabun Cuci Piring 800 ml', 'pcs', 12000, 14500, 5, 15],
                ['Kebutuhan Rumah', 'PRD-001', 'Kantong Plastik Besar', 'pack', 8000, 10000, 5, 10],
            ],
        ]);

        $this->seedBusiness([
            'business' => [
                'name' => 'Toko Busana Ceria',
                'phone' => '081200000002',
                'email' => 'halo@ceria.test',
                'address' => 'Jl. Merdeka No. 45, Yogyakarta',
            ],
            'members' => [
                ['Citra Dewi', 'owner@ceria.test', BusinessRole::Owner],
                ['Eko Prasetyo', 'admin@ceria.test', BusinessRole::Admin],
                ['Fitri Handayani', 'staff@ceria.test', BusinessRole::Staff],
            ],
            'categories' => ['Pakaian', 'Aksesoris'],
            'suppliers' => [
                ['Konveksi Maju Jaya', 'Agus', '081300000003'],
            ],
            'products' => [
                // SKU PRD-001 sengaja sama dengan Toko Berkah: boleh, karena beda bisnis
                ['Pakaian', 'PRD-001', 'Kaos Polos Hitam M', 'pcs', 35000, 55000, 5, 30],
                ['Pakaian', 'KMJ-L', 'Kemeja Batik L', 'pcs', 85000, 135000, 3, 2],          // hampir habis
                ['Aksesoris', 'HJB-01', 'Hijab Segi Empat', 'pcs', 25000, 40000, 10, 25],
                ['Aksesoris', 'GLG-01', 'Gelang Manik', 'pcs', 8000, 15000, 10, 0],          // habis
            ],
        ]);
    }

    /**
     * Membuat satu bisnis lengkap dalam satu database transaction:
     * jika ada langkah yang gagal, seluruh data bisnis ini dibatalkan.
     */
    private function seedBusiness(array $data): void
    {
        DB::transaction(function () use ($data) {
            // 1. Owner + bisnis. Lewat relasi ownedBusinesses(), owner_id terisi otomatis.
            [$ownerName, $ownerEmail] = $data['members'][0];
            $owner = User::create(['name' => $ownerName, 'email' => $ownerEmail, 'password' => 'password']);
            $business = $owner->ownedBusinesses()->create($data['business']);

            // 2. Anggota beserta role-nya di tabel business_user
            foreach ($data['members'] as [$name, $email, $role]) {
                $user = $role === BusinessRole::Owner
                    ? $owner
                    : User::create(['name' => $name, 'email' => $email, 'password' => 'password']);

                $business->users()->attach($user->id, [
                    'role' => $role->value,
                    'is_active' => true,
                    'invited_by' => $role === BusinessRole::Owner ? null : $owner->id,
                    'joined_at' => now(),
                ]);

                $user->forceFill(['current_business_id' => $business->id])->save();
            }

            // 3. Kategori dan supplier. Lewat relasi $business->..., business_id terisi otomatis.
            $categories = [];
            foreach ($data['categories'] as $categoryName) {
                $categories[$categoryName] = $business->categories()->create(['name' => $categoryName]);
            }

            foreach ($data['suppliers'] as [$name, $contact, $phone]) {
                $business->suppliers()->create(['name' => $name, 'contact_name' => $contact, 'phone' => $phone]);
            }

            // 4. Produk + stok awal. Stok tidak diisi langsung, tetapi dicatat sebagai
            //    pergerakan "initial" agar current_stock = jumlah seluruh pergerakan.
            //    (Nanti diganti dengan StockService pada Tahap 8.)
            foreach ($data['products'] as [$category, $sku, $name, $unit, $buy, $sell, $minimum, $initialStock]) {
                $product = $business->products()->create([
                    'category_id' => $categories[$category]->id,
                    'sku' => $sku,
                    'name' => $name,
                    'unit' => $unit,
                    'purchase_price' => $buy,
                    'selling_price' => $sell,
                    'minimum_stock' => $minimum,
                ]);

                if ($initialStock > 0) {
                    $business->stockMovements()->create([
                        'product_id' => $product->id,
                        'type' => MovementType::Initial,
                        'quantity_change' => $initialStock,
                        'stock_before' => 0,
                        'stock_after' => $initialStock,
                        'movement_date' => now()->toDateString(),
                        'notes' => 'Stok awal (data demo)',
                        'created_by' => $owner->id,
                    ]);

                    $product->forceFill(['current_stock' => $initialStock])->save();
                }
            }

            $this->command?->info("Bisnis demo dibuat: {$business->name}");
        });
    }
}
