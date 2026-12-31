<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** API pengaturan toko (/business) dan logo toko. */
class BusinessSettingsTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    private FilesystemAdapter $disk;

    protected function setUp(): void
    {
        parent::setUp();

        $this->disk = Storage::fake('public');
        $this->business = Business::factory()->create(['name' => 'Toko Sembako Berkah']);
        $this->owner = $this->business->owner;
    }

    public function test_every_member_can_view_business_profile(): void
    {
        $staff = $this->createMember($this->business, BusinessRole::Staff);

        $this->request('GET', '/api/v1/business', user: $staff)
            ->assertOk()
            ->assertJsonPath('data.name', 'Toko Sembako Berkah')
            ->assertJsonPath('data.timezone', 'Asia/Jakarta')
            ->assertJsonPath('data.logo_url', null);
    }

    public function test_owner_updates_business_settings(): void
    {
        $this->request('PUT', '/api/v1/business', $this->validData([
            'email' => 'Halo@Berkah.TEST',
            'timezone' => 'Asia/Makassar',
            'default_minimum_stock' => 7.5,
        ]))
            ->assertOk()
            ->assertJsonPath('message', 'Pengaturan toko berhasil disimpan.')
            ->assertJsonPath('data.name', 'Toko Berkah Jaya')
            ->assertJsonPath('data.email', 'halo@berkah.test')
            ->assertJsonPath('data.timezone', 'Asia/Makassar')
            ->assertJsonPath('data.default_minimum_stock', '7.50');

        $this->assertSame('Asia/Makassar', $this->business->refresh()->timezone);

        $log = $this->business->activityLogs()->where('action', 'business.updated')->firstOrFail();
        $this->assertSame(
            'Mengubah pengaturan toko: nama, telepon, email, alamat, zona waktu, stok minimum bawaan',
            $log->description,
        );
        $this->assertEqualsCanonicalizing(
            ['name', 'phone', 'email', 'address', 'timezone', 'default_minimum_stock'],
            $log->properties['fields'],
        );

        $this->request('GET', '/api/v1/auth/me')->assertJsonPath('data.business.timezone', 'Asia/Makassar');
    }

    public function test_saving_unchanged_settings_does_not_write_log(): void
    {
        $this->request('PUT', '/api/v1/business', $this->validData())->assertOk();
        $this->request('PUT', '/api/v1/business', $this->validData(['default_minimum_stock' => '5']))->assertOk();

        $this->assertSame(1, $this->business->activityLogs()->where('action', 'business.updated')->count());
    }

    public function test_business_settings_are_validated(): void
    {
        $this->request('PUT', '/api/v1/business', $this->validData([
            'name' => '',
            'phone' => 'telepon toko',
            'email' => 'bukan-email',
            'timezone' => 'Europe/London',
            'default_minimum_stock' => -1,
        ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'phone', 'email', 'timezone', 'default_minimum_stock'])
            ->assertJsonPath('errors.timezone.0', 'Pilih zona waktu WIB, WITA, atau WIT.');

        $this->assertSame('Toko Sembako Berkah', $this->business->refresh()->name);
    }

    public function test_only_owner_can_change_business_settings(): void
    {
        $admin = $this->createMember($this->business, BusinessRole::Admin);
        $staff = $this->createMember($this->business, BusinessRole::Staff);

        foreach ([$admin, $staff] as $user) {
            $this->request('PUT', '/api/v1/business', $this->validData(), $user)->assertForbidden();
            $this->request('POST', '/api/v1/business/logo', ['logo' => UploadedFile::fake()->image('logo.png')], $user)
                ->assertForbidden();
            $this->request('DELETE', '/api/v1/business/logo', user: $user)->assertForbidden();
        }

        $this->assertSame('Toko Sembako Berkah', $this->business->refresh()->name);
    }

    public function test_owner_uploads_replaces_and_deletes_logo(): void
    {
        $response = $this->request('POST', '/api/v1/business/logo', ['logo' => UploadedFile::fake()->image('logo.png', 300, 300)])
            ->assertOk()
            ->assertJsonPath('message', 'Logo toko berhasil disimpan.');

        $oldPath = $this->business->refresh()->logo_path;
        $this->assertStringStartsWith("logos/{$this->business->id}/", $oldPath);
        $this->disk->assertExists($oldPath);
        $this->assertSame($this->disk->url($oldPath), $response->json('data.logo_url'));

        $this->request('POST', '/api/v1/business/logo', ['logo' => UploadedFile::fake()->create('logo.webp', 50, 'image/webp')])
            ->assertOk();

        $newPath = $this->business->refresh()->logo_path;
        $this->disk->assertMissing($oldPath);
        $this->disk->assertExists($newPath);

        $this->request('DELETE', '/api/v1/business/logo')
            ->assertOk()
            ->assertJsonPath('data.logo_url', null);

        $this->disk->assertMissing($newPath);
        $this->assertNull($this->business->refresh()->logo_path);

        $this->request('DELETE', '/api/v1/business/logo')
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Toko ini belum memiliki logo.');
    }

    public function test_logo_must_be_an_allowed_image_up_to_2_mb(): void
    {
        $rejected = [
            UploadedFile::fake()->create('logo.pdf', 100, 'application/pdf'),
            UploadedFile::fake()->create('logo.svg', 10, 'image/svg+xml'),
            UploadedFile::fake()->create('logo.png', 2049, 'image/png'),
        ];

        foreach ($rejected as $file) {
            $this->request('POST', '/api/v1/business/logo', ['logo' => $file])
                ->assertUnprocessable()
                ->assertJsonValidationErrors('logo');
        }

        $this->assertNull($this->business->refresh()->logo_path);
        $this->assertSame([], $this->disk->allFiles());
    }

    public function test_settings_change_only_the_active_business(): void
    {
        $other = Business::factory()->create(['name' => 'Toko Busana Ceria']);

        $this->request('PUT', '/api/v1/business', $this->validData(['business_id' => $other->id]))->assertOk();

        $this->assertSame('Toko Busana Ceria', $other->refresh()->name);
        $this->assertSame('Toko Berkah Jaya', $this->business->refresh()->name);
    }

    public function test_unknown_timezone_in_database_falls_back_to_wib(): void
    {
        // Nilai yang tidak dikenal PHP, mis. diubah manual lewat phpMyAdmin.
        Business::query()->whereKey($this->business->id)->update(['timezone' => 'Medan']);

        $this->request('GET', '/api/v1/business')
            ->assertOk()
            ->assertJsonPath('data.timezone', Business::DEFAULT_TIMEZONE);

        $this->request('GET', '/api/v1/dashboard')->assertOk();
    }

    private function request(string $method, string $uri, array $data = [], ?User $user = null): TestResponse
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($user ?? $this->owner))->json($method, $uri, $data);
    }

    private function validData(array $overrides = []): array
    {
        return [
            'name' => 'Toko Berkah Jaya',
            'phone' => '0812-3456-7890',
            'email' => 'toko@berkah.test',
            'address' => 'Jl. Pasar Baru No. 12, Bandung',
            'timezone' => 'Asia/Jakarta',
            'default_minimum_stock' => 5,
            ...$overrides,
        ];
    }
}
