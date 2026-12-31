<?php

namespace Database\Seeders;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\User;
use App\Services\StockService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Data demo lokal: dua tenant dengan anggota (owner, admin, staff), kategori,
 * supplier, pelanggan, dan produk berstok awal.
 *
 * Password seluruh akun demo: "password". Tidak dijalankan di environment production.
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
                'address' => 'Jl. Pasar Baru No. 12, Medan',
            ],
            'members' => [
                ['Farman Faisal', 'owner@berkah.test', BusinessRole::Owner],
                ['Ani Lestari', 'admin@berkah.test', BusinessRole::Admin],
                ['Dedi Kurniawan', 'staff@berkah.test', BusinessRole::Staff],
            ],
            'categories' => ['Sembako', 'Minuman', 'Kebutuhan Rumah'],
            'suppliers' => [
                ['CV Sumber Pangan', 'Hendra', '081300000001'],
                ['PT Segar Minuman', 'Rina', '081300000002'],
            ],
            // [nama, telepon, batas kasbon (null = tanpa batas)]
            'customers' => [
                ['Bu Sari', '081211112222', 500000],
                ['Pak Joko', '081233334444', null],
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
            'customers' => [
                ['Mbak Rina', '081255556666', 300000],
            ],
            'products' => [
                // SKU PRD-001 sama dengan tenant lain untuk memverifikasi keunikan per bisnis.
                ['Pakaian', 'PRD-001', 'Kaos Polos Hitam M', 'pcs', 35000, 55000, 5, 30],
                ['Pakaian', 'KMJ-L', 'Kemeja Batik L', 'pcs', 85000, 135000, 3, 2],          // hampir habis
                ['Aksesoris', 'HJB-01', 'Hijab Segi Empat', 'pcs', 25000, 40000, 10, 25],
                ['Aksesoris', 'GLG-01', 'Gelang Manik', 'pcs', 8000, 15000, 10, 0],          // habis
            ],
        ]);
    }

    /** Membuat satu tenant lengkap secara atomik. */
    private function seedBusiness(array $data): void
    {
        DB::transaction(function () use ($data) {
            // Owner dan bisnis (owner_id diisi oleh relasi).
            [$ownerName, $ownerEmail] = $data['members'][0];
            $owner = User::create(['name' => $ownerName, 'email' => $ownerEmail, 'password' => 'password']);
            $business = $owner->ownedBusinesses()->create($data['business']);

            // Keanggotaan dan role.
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

            // Data master (business_id diisi oleh relasi).
            $categories = [];
            foreach ($data['categories'] as $categoryName) {
                $categories[$categoryName] = $business->categories()->create(['name' => $categoryName]);
            }

            foreach ($data['suppliers'] as [$name, $contact, $phone]) {
                $business->suppliers()->create(['name' => $name, 'contact_name' => $contact, 'phone' => $phone]);
            }

            foreach ($data['customers'] as [$name, $phone, $creditLimit]) {
                $business->customers()->create(['name' => $name, 'phone' => $phone, 'credit_limit' => $creditLimit]);
            }

            // Stok awal dicatat lewat StockService (movement "initial"), sama seperti tambah produk dari API.
            $stockService = app(StockService::class);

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
                    $stockService->record($product, MovementType::Initial, $initialStock, [
                        'notes' => 'Stok awal (data demo)',
                        'created_by' => $owner->id,
                    ]);
                }
            }

            $this->command?->info("Bisnis demo dibuat: {$business->name}");
        });
    }
}
