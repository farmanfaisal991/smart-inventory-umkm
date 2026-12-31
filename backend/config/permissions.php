<?php

/*
|--------------------------------------------------------------------------
| Izin per role
|--------------------------------------------------------------------------
| Diperiksa melalui Gate (AppServiceProvider), mis. middleware 'can:products.manage'.
| Daftar yang sama dikirim lewat GET /api/v1/auth/me untuk kebutuhan tampilan;
| otorisasi tetap ditegakkan di backend.
*/

return [

    'roles' => [

        'owner' => [
            'dashboard.view', 'dashboard.view_value',
            'products.view', 'products.view_cost', 'products.manage',
            'categories.view', 'categories.manage',
            'suppliers.manage',
            'purchases.manage', 'purchases.cancel_completed',
            'sales.record', 'sales.view_all', 'sales.cancel',
            'customers.view', 'customers.manage', 'kasbon.pay', 'kasbon.cancel',
            'stock.record', 'stock.reverse', 'stock.history.view_all',
            'opname.manage',
            'reports.view', 'reports.purchases',
            'users.manage', 'business.manage', 'activity_logs.view',
        ],

        'admin' => [
            'dashboard.view', 'dashboard.view_value',
            'products.view', 'products.view_cost', 'products.manage',
            'categories.view', 'categories.manage',
            'suppliers.manage',
            'purchases.manage',
            'sales.record', 'sales.view_all', 'sales.cancel',
            'customers.view', 'customers.manage', 'kasbon.pay', 'kasbon.cancel',
            'stock.record', 'stock.reverse', 'stock.history.view_all',
            'opname.manage',
            'reports.view',
        ],

        'staff' => [
            'dashboard.view',
            'products.view',
            'categories.view',
            'sales.record',
            'customers.view', 'kasbon.pay',
            'stock.record',
        ],

    ],

];
