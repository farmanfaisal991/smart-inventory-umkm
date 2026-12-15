<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * API supplier: daftar dan pencarian, tambah/ubah beserta validasi (SUP-01 s.d. SUP-05),
 * arsip dan pulihkan (SUP-06), hak akses (SUP-07), dan isolasi tenant (SUP-08).
 */
class SupplierTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
    }

    public function test_list_contains_only_own_active_suppliers_sorted_by_name(): void
    {
        Supplier::factory()->for($this->business)->create(['name' => 'PT Segar Minuman']);
        Supplier::factory()->for($this->business)->create(['name' => 'CV Sumber Pangan']);
        Supplier::factory()->for($this->business)->create(['name' => 'Agen Lama'])->delete();
        Supplier::factory()->create(['name' => 'Milik Toko Lain']);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->getJson('/api/v1/suppliers')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'CV Sumber Pangan')
            ->assertJsonPath('data.1.name', 'PT Segar Minuman')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.per_page', 15);

        $this->withToken($token)
            ->getJson('/api/v1/suppliers?per_page=1&page=2')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'PT Segar Minuman')
            ->assertJsonPath('meta.last_page', 2);
    }

    /** SUP-05 */
    public function test_search_matches_name_contact_or_phone(): void
    {
        Supplier::factory()->for($this->business)->create([
            'name' => 'CV Sumber Pangan',
            'contact_name' => 'Hendra',
            'phone' => '081300000001',
        ]);
        Supplier::factory()->for($this->business)->create([
            'name' => 'PT Segar Minuman',
            'contact_name' => 'Rina',
            'phone' => '082200000002',
        ]);
        $token = $this->tokenFor($this->owner);

        $searches = [
            'pangan' => 'CV Sumber Pangan',
            'RINA' => 'PT Segar Minuman',
            '0813' => 'CV Sumber Pangan',
        ];

        foreach ($searches as $term => $expectedName) {
            $this->withToken($token)
                ->getJson('/api/v1/suppliers?search='.urlencode($term))
                ->assertJsonCount(1, 'data')
                ->assertJsonPath('data.0.name', $expectedName);
        }

        // % dicari sebagai karakter biasa, bukan wildcard yang mencocokkan semua supplier.
        $this->withToken($token)
            ->getJson('/api/v1/suppliers?search='.urlencode('%'))
            ->assertJsonCount(0, 'data');
    }

    /** SUP-01, MT-05 */
    public function test_owner_creates_supplier_in_active_business_and_activity_is_logged(): void
    {
        $otherBusiness = Business::factory()->create();

        $response = $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/suppliers', [
                'name' => 'CV Sumber Pangan',
                'contact_name' => 'Hendra',
                'phone' => '+62 813-0000-0001',
                'email' => 'Order@SumberPangan.test',
                'address' => 'Jl. Pasar Induk No. 5, Bandung',
                'notes' => 'Kirim setiap Senin',
                'business_id' => $otherBusiness->id,
            ])
            ->assertCreated()
            ->assertJsonPath('message', 'Supplier berhasil ditambahkan.')
            ->assertJsonPath('data.name', 'CV Sumber Pangan')
            ->assertJsonPath('data.phone', '+62 813-0000-0001')
            ->assertJsonPath('data.email', 'order@sumberpangan.test')
            ->assertJsonPath('data.notes', 'Kirim setiap Senin');

        $this->assertDatabaseHas('suppliers', [
            'id' => $response->json('data.id'),
            'business_id' => $this->business->id,
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'business_id' => $this->business->id,
            'action' => 'supplier.created',
            'subject_id' => $response->json('data.id'),
        ]);
    }

    public function test_admin_can_create_supplier_with_name_only(): void
    {
        $token = $this->tokenFor($this->createMember($this->business, BusinessRole::Admin));

        $this->withToken($token)
            ->postJson('/api/v1/suppliers', ['name' => 'Agen Telur Pak Darto'])
            ->assertCreated()
            ->assertJsonPath('data.contact_name', null)
            ->assertJsonPath('data.phone', null);
    }

    /** SUP-04 */
    public function test_invalid_supplier_data_is_rejected(): void
    {
        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/suppliers', [
                'name' => '   ',
                'contact_name' => str_repeat('a', 101),
                'phone' => 'telepon-abc',
                'email' => 'bukan-email',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'contact_name', 'phone', 'email'])
            ->assertJsonPath(
                'errors.phone.0',
                'Nomor telepon hanya boleh berisi angka, spasi, +, -, dan tanda kurung (8–20 karakter).',
            );

        $this->assertDatabaseCount('suppliers', 0);
    }

    /** SUP-02 */
    public function test_name_must_be_unique_within_business_including_archived(): void
    {
        Supplier::factory()->for($this->business)->create(['name' => 'CV Sumber Pangan'])->delete();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/suppliers', ['name' => 'cv sumber pangan'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'name' => 'Nama supplier sudah dipakai (termasuk supplier yang diarsipkan).',
            ]);
    }

    /** SUP-03 */
    public function test_same_name_is_allowed_in_another_business(): void
    {
        Supplier::factory()->create(['name' => 'CV Sumber Pangan']);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/suppliers', ['name' => 'CV Sumber Pangan'])
            ->assertCreated();
    }

    public function test_owner_updates_supplier_and_only_changed_fields_are_logged(): void
    {
        $supplier = Supplier::factory()->for($this->business)->create([
            'name' => 'CV Sumber Pangan',
            'phone' => '081300000001',
        ]);

        $this->withToken($this->tokenFor($this->owner))
            ->putJson("/api/v1/suppliers/{$supplier->id}", [
                'name' => 'CV Sumber Pangan',
                'phone' => '081300000009',
                'notes' => 'Minimal order 10 karung',
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Supplier berhasil diperbarui.')
            ->assertJsonPath('data.phone', '081300000009')
            ->assertJsonPath('data.notes', 'Minimal order 10 karung');

        $log = ActivityLog::query()->where('action', 'supplier.updated')->sole();
        $this->assertSame('081300000001', $log->properties['before']['phone']);
        $this->assertSame('Minimal order 10 karung', $log->properties['after']['notes']);
        $this->assertArrayNotHasKey('name', $log->properties['after']);
    }

    /** SUP-06 */
    public function test_archived_supplier_leaves_active_list_and_can_be_restored(): void
    {
        $supplier = Supplier::factory()->for($this->business)->create(['name' => 'CV Sumber Pangan']);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->deleteJson("/api/v1/suppliers/{$supplier->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Supplier berhasil diarsipkan.');

        $this->assertSoftDeleted($supplier);
        $this->withToken($token)->getJson('/api/v1/suppliers')->assertJsonCount(0, 'data');
        $this->withToken($token)->getJson("/api/v1/suppliers/{$supplier->id}")->assertNotFound();
        $this->withToken($token)
            ->getJson('/api/v1/suppliers?status=archived')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'CV Sumber Pangan');

        $this->withToken($token)
            ->postJson("/api/v1/suppliers/{$supplier->id}/restore")
            ->assertOk()
            ->assertJsonPath('message', 'Supplier berhasil dipulihkan.')
            ->assertJsonPath('data.name', 'CV Sumber Pangan');

        $this->assertNotSoftDeleted($supplier);
        $this->withToken($token)->getJson('/api/v1/suppliers')->assertJsonCount(1, 'data');

        foreach (['supplier.archived', 'supplier.restored'] as $action) {
            $this->assertDatabaseHas('activity_logs', ['action' => $action, 'subject_id' => $supplier->id]);
        }
    }

    public function test_restoring_supplier_that_is_not_archived_is_rejected(): void
    {
        $supplier = Supplier::factory()->for($this->business)->create();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/suppliers/{$supplier->id}/restore")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Supplier ini tidak sedang diarsipkan.');
    }

    /** SUP-07 */
    public function test_staff_cannot_access_suppliers(): void
    {
        $supplier = Supplier::factory()->for($this->business)->create();
        $archived = Supplier::factory()->for($this->business)->create();
        $archived->delete();
        $token = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($token)->getJson('/api/v1/suppliers')->assertForbidden();
        $this->withToken($token)->getJson("/api/v1/suppliers/{$supplier->id}")->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/suppliers', ['name' => 'Baru'])->assertForbidden();
        $this->withToken($token)->putJson("/api/v1/suppliers/{$supplier->id}", ['name' => 'Ubah'])->assertForbidden();
        $this->withToken($token)->deleteJson("/api/v1/suppliers/{$supplier->id}")->assertForbidden();
        $this->withToken($token)->postJson("/api/v1/suppliers/{$archived->id}/restore")->assertForbidden();

        $this->assertDatabaseCount('suppliers', 2);
        $this->assertNotSoftDeleted($supplier);
        $this->assertSoftDeleted($archived);
    }

    /** SUP-08, MT-03, MT-04 */
    public function test_cannot_access_supplier_of_another_business(): void
    {
        $foreign = Supplier::factory()->create(['name' => 'Milik Toko Lain']);
        $foreignArchived = Supplier::factory()->create();
        $foreignArchived->delete();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)->getJson("/api/v1/suppliers/{$foreign->id}")->assertNotFound();
        $this->withToken($token)->putJson("/api/v1/suppliers/{$foreign->id}", ['name' => 'Diubah'])->assertNotFound();
        $this->withToken($token)->deleteJson("/api/v1/suppliers/{$foreign->id}")->assertNotFound();
        $this->withToken($token)->postJson("/api/v1/suppliers/{$foreignArchived->id}/restore")->assertNotFound();
        $this->withToken($token)->getJson('/api/v1/suppliers?status=archived')->assertJsonCount(0, 'data');

        $this->assertDatabaseHas('suppliers', ['id' => $foreign->id, 'name' => 'Milik Toko Lain']);
        $this->assertNotSoftDeleted($foreign);
        $this->assertSoftDeleted($foreignArchived);
    }

    public function test_invalid_list_parameters_are_rejected(): void
    {
        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/suppliers?status=deleted&per_page=500')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status', 'per_page']);
    }
}
