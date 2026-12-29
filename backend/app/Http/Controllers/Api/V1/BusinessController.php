<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\BusinessLogoRequest;
use App\Http\Requests\BusinessRequest;
use App\Http\Resources\BusinessResource;
use App\Services\ActivityLogger;
use App\Support\CurrentBusiness;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

/**
 * Profil dan pengaturan toko aktif. Semua anggota boleh melihat; mengubah khusus business.manage.
 */
class BusinessController extends Controller
{
    // Nama kolom yang tampil di deskripsi log aktivitas.
    private const FIELD_LABELS = [
        'name' => 'nama',
        'phone' => 'telepon',
        'email' => 'email',
        'address' => 'alamat',
        'timezone' => 'zona waktu',
        'default_minimum_stock' => 'stok minimum bawaan',
    ];

    /**
     * GET /api/v1/business
     */
    public function show(CurrentBusiness $currentBusiness): BusinessResource
    {
        return new BusinessResource($currentBusiness->business());
    }

    /**
     * PUT /api/v1/business
     */
    public function update(BusinessRequest $request, CurrentBusiness $currentBusiness): JsonResponse
    {
        $business = $currentBusiness->business();
        $business->fill($request->validated());
        $changed = array_keys($business->getDirty());
        $business->save();

        if ($changed !== []) {
            $labels = array_map(fn (string $field) => self::FIELD_LABELS[$field] ?? $field, $changed);

            ActivityLogger::log(
                'business.updated',
                'Mengubah pengaturan toko: '.implode(', ', $labels),
                $business,
                ['fields' => $changed],
            );
        }

        return response()->json([
            'message' => 'Pengaturan toko berhasil disimpan.',
            'data' => new BusinessResource($business),
        ]);
    }

    /**
     * POST /api/v1/business/logo (multipart/form-data, field "logo")
     *
     * Logo lama baru dihapus setelah logo baru tersimpan.
     */
    public function storeLogo(BusinessLogoRequest $request, CurrentBusiness $currentBusiness): JsonResponse
    {
        $business = $currentBusiness->business();
        $oldPath = $business->logo_path;

        $path = $request->file('logo')->store("logos/{$business->id}", 'public');
        abort_if($path === false, 500, 'Logo gagal disimpan. Silakan coba lagi.');

        $business->forceFill(['logo_path' => $path])->save();

        if ($oldPath) {
            Storage::disk('public')->delete($oldPath);
        }

        ActivityLogger::log('business.logo_updated', 'Memperbarui logo toko', $business);

        return response()->json([
            'message' => 'Logo toko berhasil disimpan.',
            'data' => new BusinessResource($business),
        ]);
    }

    /**
     * DELETE /api/v1/business/logo
     */
    public function destroyLogo(CurrentBusiness $currentBusiness): JsonResponse
    {
        $business = $currentBusiness->business();

        if (! $business->logo_path) {
            return response()->json(['message' => 'Toko ini belum memiliki logo.'], 422);
        }

        Storage::disk('public')->delete($business->logo_path);
        $business->forceFill(['logo_path' => null])->save();

        ActivityLogger::log('business.logo_deleted', 'Menghapus logo toko', $business);

        return response()->json([
            'message' => 'Logo toko berhasil dihapus.',
            'data' => new BusinessResource($business),
        ]);
    }
}
