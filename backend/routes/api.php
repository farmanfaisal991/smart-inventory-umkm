<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\ProductImageController;
use App\Http\Controllers\Api\V1\PurchaseOrderController;
use App\Http\Controllers\Api\V1\SaleController;
use App\Http\Controllers\Api\V1\StockMovementController;
use App\Http\Controllers\Api\V1\SupplierController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API v1 (prefix /api/v1)
|--------------------------------------------------------------------------
| Lapisan akses:
| - publik       : dibatasi throttle
| - auth:sanctum : wajib bearer token yang valid
| - business     : wajib anggota aktif bisnis aktif; data tenant ter-scope otomatis
| - can:<izin>   : izin role (config/permissions.php)
*/

Route::prefix('v1')->group(function () {
    Route::get('/health', HealthController::class);
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');

    Route::middleware('auth:sanctum')->group(function () {
        // Tidak memerlukan keanggotaan aktif agar token tetap dapat dicabut.
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        // Seluruh endpoint data tenant wajib berada di grup ini.
        Route::middleware('business')->group(function () {
            Route::get('/dashboard', DashboardController::class)->middleware('can:dashboard.view');
            Route::get('/auth/me', [AuthController::class, 'me']);

            Route::middleware('can:categories.view')->group(function () {
                Route::get('/categories', [CategoryController::class, 'index']);
                Route::get('/categories/{category}', [CategoryController::class, 'show']);
            });

            Route::middleware('can:categories.manage')->group(function () {
                Route::post('/categories', [CategoryController::class, 'store']);
                Route::put('/categories/{category}', [CategoryController::class, 'update']);
                Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);
            });

            Route::middleware('can:products.view')->group(function () {
                Route::get('/products', [ProductController::class, 'index']);
                Route::get('/products/{product}', [ProductController::class, 'show']);
            });

            Route::middleware('can:products.manage')->group(function () {
                Route::post('/products', [ProductController::class, 'store']);
                Route::put('/products/{product}', [ProductController::class, 'update']);
                Route::post('/products/{product}/image', [ProductImageController::class, 'store']);
                Route::delete('/products/{product}/image', [ProductImageController::class, 'destroy']);
                Route::delete('/products/{product}', [ProductController::class, 'destroy']);

                // withTrashed(): produk yang diarsipkan tetap ditemukan oleh route model binding.
                Route::post('/products/{product}/restore', [ProductController::class, 'restore'])
                    ->withTrashed();
            });

            // Riwayat untuk staff hanya berisi transaksinya sendiri (lihat StockMovementController).
            Route::middleware('can:stock.record')->group(function () {
                Route::get('/stock-reasons', [StockMovementController::class, 'reasons']);
                Route::get('/stock-movements', [StockMovementController::class, 'index']);
                Route::post('/stock-movements', [StockMovementController::class, 'store']);
            });

            // Membatalkan pembelian yang sudah selesai juga memerlukan purchases.cancel_completed
            // (diperiksa di controller dan PurchaseService).
            Route::middleware('can:purchases.manage')->group(function () {
                Route::get('/purchase-orders', [PurchaseOrderController::class, 'index']);
                Route::post('/purchase-orders', [PurchaseOrderController::class, 'store']);
                Route::get('/purchase-orders/{purchaseOrder}', [PurchaseOrderController::class, 'show']);
                Route::put('/purchase-orders/{purchaseOrder}', [PurchaseOrderController::class, 'update']);
                Route::post('/purchase-orders/{purchaseOrder}/complete', [PurchaseOrderController::class, 'complete']);
                Route::post('/purchase-orders/{purchaseOrder}/cancel', [PurchaseOrderController::class, 'cancel']);
            });

            // Tanpa sales.view_all, pengguna hanya melihat nota yang ia catat (dibatasi di SaleController).
            Route::middleware('can:sales.record')->group(function () {
                Route::get('/sales', [SaleController::class, 'index']);
                Route::post('/sales', [SaleController::class, 'store']);
                Route::get('/sales/{sale}', [SaleController::class, 'show']);
            });

            Route::middleware('can:sales.cancel')->group(function () {
                Route::post('/sales/{sale}/cancel', [SaleController::class, 'cancel']);
            });

            Route::middleware('can:stock.reverse')->group(function () {
                Route::post('/stock-movements/{movement}/reverse', [StockMovementController::class, 'reverse']);
            });

            Route::middleware('can:suppliers.manage')->group(function () {
                Route::get('/suppliers', [SupplierController::class, 'index']);
                Route::post('/suppliers', [SupplierController::class, 'store']);
                Route::get('/suppliers/{supplier}', [SupplierController::class, 'show']);
                Route::put('/suppliers/{supplier}', [SupplierController::class, 'update']);
                Route::delete('/suppliers/{supplier}', [SupplierController::class, 'destroy']);

                // withTrashed(): supplier yang diarsipkan tetap ditemukan oleh route model binding.
                Route::post('/suppliers/{supplier}/restore', [SupplierController::class, 'restore'])
                    ->withTrashed();
            });
        });
    });
});
