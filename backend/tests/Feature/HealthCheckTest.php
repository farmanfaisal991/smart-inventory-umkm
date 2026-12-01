<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Automated test pertama: memastikan endpoint /api/v1/health bekerja
 * dan semua error di bawah /api dikembalikan dalam format JSON.
 */
class HealthCheckTest extends TestCase
{
    public function test_health_endpoint_returns_ok_in_json(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertOk() // status HTTP 200
            ->assertJson([
                'status' => 'ok',
                'api_version' => 'v1',
                'database' => 'ok',
            ])
            ->assertJsonStructure(['status', 'app', 'api_version', 'database', 'server_time']);
    }

    public function test_health_endpoint_does_not_expose_database_details(): void
    {
        $data = $this->getJson('/api/v1/health')->json();

        // Hanya 5 kunci yang boleh keluar, tidak ada nama database/username/host
        $this->assertSame(['status', 'app', 'api_version', 'database', 'server_time'], array_keys($data));
    }

    public function test_unknown_api_route_returns_json_404(): void
    {
        $this->getJson('/api/v1/alamat-yang-tidak-ada')
            ->assertNotFound() // status HTTP 404
            ->assertJsonStructure(['message']);
    }
}
