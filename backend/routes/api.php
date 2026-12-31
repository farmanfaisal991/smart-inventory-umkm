<?php

use App\Http\Controllers\Api\V1\ActivityLogController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BusinessController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\CustomerController;
use App\Http\Controllers\Api\V1\CustomerPaymentController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\MemberController;
use App\Http\Controllers\Api\V1\PasswordResetController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\ProductImageController;
use App\Http\Controllers\Api\V1\ProductImportController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\PurchaseOrderController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SaleController;
use App\Http\Controllers\Api\V1\StockMovementController;
use App\Http\Controllers\Api\V1\StockOpnameController;
use App\Http\Controllers\Api\V1\SupplierController;
use App\Services\ReportService;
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

    // Dibatasi per IP agar tidak dipakai mengirim email massal atau menebak token.
    Route::middleware('throttle:password-reset')->group(function () {
        Route::post('/auth/forgot-password', [PasswordResetController::class, 'forgot']);
        Route::post('/auth/reset-password', [PasswordResetController::class, 'reset']);
    });

    Route::middleware('auth:sanctum')->group(function () {
        // Tidak memerlukan keanggotaan aktif agar token tetap dapat dicabut.
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        // Seluruh endpoint data tenant wajib berada di grup ini.
        Route::middleware('business')->group(function () {
            Route::get('/dashboard', DashboardController::class)->middleware('can:dashboard.view');
            Route::get('/auth/me', [AuthController::class, 'me']);
            Route::put('/auth/profile', [ProfileController::class, 'update']);
            // Dibatasi agar password saat ini tidak bisa ditebak berulang kali.
            Route::put('/auth/password', [ProfileController::class, 'password'])->middleware('throttle:6,1');
            Route::get('/business', [BusinessController::class, 'show']);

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
                Route::get('/products/import/template', [ProductImportController::class, 'template']);
                Route::post('/products/import', [ProductImportController::class, 'store']);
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

            // Pelanggan dan kasbon. Staf boleh melihat sisa kasbon dan menerima pembayaran;
            // mengelola pelanggan dan membatalkan pembayaran khusus pemilik/admin.
            Route::middleware('can:customers.view')->group(function () {
                Route::get('/customers', [CustomerController::class, 'index']);
                Route::get('/customers/{customer}', [CustomerController::class, 'show']);
                Route::get('/customers/{customer}/ledger', [CustomerController::class, 'ledger']);
            });

            Route::middleware('can:customers.manage')->group(function () {
                Route::post('/customers', [CustomerController::class, 'store']);
                Route::put('/customers/{customer}', [CustomerController::class, 'update']);
                Route::delete('/customers/{customer}', [CustomerController::class, 'destroy']);

                // withTrashed(): pelanggan yang diarsipkan tetap ditemukan oleh route model binding.
                Route::post('/customers/{customer}/restore', [CustomerController::class, 'restore'])
                    ->withTrashed();
            });

            Route::middleware('can:kasbon.pay')->group(function () {
                Route::post('/customers/{customer}/payments', [CustomerPaymentController::class, 'store']);
            });

            Route::middleware('can:kasbon.cancel')->group(function () {
                Route::post('/customer-payments/{customerPayment}/cancel', [CustomerPaymentController::class, 'cancel']);
            });

            // Laporan pembelian juga memerlukan reports.purchases (diperiksa di ReportController).
            Route::middleware('can:reports.view')->group(function () {
                Route::get('/reports/{type}', [ReportController::class, 'show'])
                    ->whereIn('type', ReportService::TYPES);
                Route::get('/reports/{type}/export', [ReportController::class, 'export'])
                    ->whereIn('type', ReportService::TYPES);
            });

            // Draft boleh diubah atau dihapus; opname selesai tetap tersimpan (lihat StockOpnameService).
            Route::middleware('can:opname.manage')->group(function () {
                Route::get('/stock-opnames', [StockOpnameController::class, 'index']);
                Route::post('/stock-opnames', [StockOpnameController::class, 'store']);
                Route::get('/stock-opnames/{stockOpname}', [StockOpnameController::class, 'show']);
                Route::put('/stock-opnames/{stockOpname}', [StockOpnameController::class, 'update']);
                Route::post('/stock-opnames/{stockOpname}/complete', [StockOpnameController::class, 'complete']);
                Route::delete('/stock-opnames/{stockOpname}', [StockOpnameController::class, 'destroy']);
            });

            Route::middleware('can:stock.reverse')->group(function () {
                Route::post('/stock-movements/{movement}/reverse', [StockMovementController::class, 'reverse']);
            });

            Route::middleware('can:business.manage')->group(function () {
                Route::put('/business', [BusinessController::class, 'update']);
                Route::post('/business/logo', [BusinessController::class, 'storeLogo']);
                Route::delete('/business/logo', [BusinessController::class, 'destroyLogo']);
            });

            // User bukan data tenant; keanggotaan dicari lewat toko aktif (lihat MemberController).
            Route::middleware('can:users.manage')->group(function () {
                Route::get('/users', [MemberController::class, 'index']);
                Route::post('/users', [MemberController::class, 'store']);
                Route::put('/users/{user}', [MemberController::class, 'update']);
            });

            Route::middleware('can:activity_logs.view')->group(function () {
                Route::get('/activity-logs', [ActivityLogController::class, 'index']);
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
