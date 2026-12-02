<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Endpoint health dan format error JSON untuk /api.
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

        // Tidak boleh mengekspos detail koneksi database.
        $this->assertSame(['status', 'app', 'api_version', 'database', 'server_time'], array_keys($data));
    }

    public function test_unknown_api_route_returns_json_404(): void
    {
        $this->getJson('/api/v1/alamat-yang-tidak-ada')
            ->assertNotFound()
            ->assertJsonStructure(['message']);
    }
}
