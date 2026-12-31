<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\KasbonException;
use App\Http\Controllers\Controller;
use App\Http\Requests\CustomerIndexRequest;
use App\Http\Requests\CustomerRequest;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use App\Services\ActivityLogger;
use App\Services\KasbonService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Pelanggan milik bisnis aktif beserta sisa kasbonnya.
 *
 * Query otomatis dibatasi ke bisnis aktif (BelongsToBusiness). Pelanggan bisnis lain dan
 * pelanggan yang diarsipkan menghasilkan 404 melalui route model binding, kecuali route
 * pemulihan yang memakai withTrashed().
 */
class CustomerController extends Controller
{
    /**
     * GET /api/v1/customers
     *
     * Filter: search (nama atau telepon), status=archived, balance=outstanding (masih berutang).
     * summary: total sisa kasbon dan jumlah pelanggan aktif yang masih berutang.
     */
    public function index(CustomerIndexRequest $request, KasbonService $kasbon): AnonymousResourceCollection
    {
        $filters = $request->safe();
        $query = Customer::query()->withBalance();

        if ($filters->filled('search')) {
            $query->search($filters->input('search'));
        }

        if ($filters->input('status') === 'archived') {
            $query->onlyTrashed();
        }

        if ($filters->input('balance') === 'outstanding') {
            $query->withOutstandingBalance();
        }

        $customers = $query
            ->orderBy('name')
            ->orderBy('id')
            ->paginate($filters->integer('per_page', 15))
            ->withQueryString();

        return CustomerResource::collection($customers)
            ->additional(['summary' => $kasbon->outstandingSummary()]);
    }

    public function store(CustomerRequest $request): JsonResponse
    {
        $customer = Customer::create($request->validated());

        ActivityLogger::log('customer.created', "Menambahkan pelanggan {$customer->name}", $customer);

        return response()->json([
            'message' => 'Pelanggan berhasil ditambahkan.',
            'data' => new CustomerResource($this->withBalance($customer)),
        ], 201);
    }

    public function show(Customer $customer): CustomerResource
    {
        return new CustomerResource($this->withBalance($customer));
    }

    /**
     * PUT /api/v1/customers/{customer}
     */
    public function update(CustomerRequest $request, Customer $customer): JsonResponse
    {
        $original = $customer->getOriginal();

        $customer->update($request->validated());

        $changed = array_keys(Arr::except($customer->getChanges(), 'updated_at'));

        if ($changed !== []) {
            ActivityLogger::log('customer.updated', "Mengubah pelanggan {$customer->name}", $customer, [
                'before' => Arr::only($original, $changed),
                'after' => $customer->only($changed),
            ]);
        }

        return response()->json([
            'message' => 'Pelanggan berhasil diperbarui.',
            'data' => new CustomerResource($this->withBalance($customer)),
        ]);
    }

    /**
     * DELETE /api/v1/customers/{customer}
     *
     * Mengarsipkan pelanggan (soft delete). Ditolak jika masih ada sisa kasbon, agar utang
     * pelanggan tidak tersembunyi dari daftar.
     */
    public function destroy(Customer $customer, KasbonService $kasbon): JsonResponse
    {
        DB::transaction(function () use ($customer, $kasbon) {
            // Dikunci agar tidak ada nota kasbon baru di antara pengecekan dan pengarsipan.
            $locked = Customer::query()->lockForUpdate()->findOrFail($customer->id);
            $balance = $kasbon->balance($locked);

            if ($balance->isPositive()) {
                throw KasbonException::customerHasBalance($locked, KasbonService::rupiah($balance));
            }

            $locked->delete();
        });

        ActivityLogger::log('customer.archived', "Mengarsipkan pelanggan {$customer->name}", $customer);

        return response()->json([
            'message' => 'Pelanggan berhasil diarsipkan.',
        ]);
    }

    /**
     * POST /api/v1/customers/{customer}/restore
     *
     * Route memakai withTrashed() agar pelanggan arsip ditemukan.
     */
    public function restore(Customer $customer): JsonResponse
    {
        if (! $customer->trashed()) {
            return response()->json([
                'message' => 'Pelanggan ini tidak sedang diarsipkan.',
            ], 422);
        }

        $customer->restore();

        ActivityLogger::log('customer.restored', "Memulihkan pelanggan {$customer->name}", $customer);

        return response()->json([
            'message' => 'Pelanggan berhasil dipulihkan.',
            'data' => new CustomerResource($this->withBalance($customer)),
        ]);
    }

    /**
     * GET /api/v1/customers/{customer}/ledger
     *
     * Buku kasbon: nota kasbon dan pembayaran (terbaru lebih dulu, maks. 200 baris) beserta
     * sisa kasbon setelah tiap baris.
     */
    public function ledger(Customer $customer, KasbonService $kasbon): JsonResponse
    {
        $ledger = $kasbon->ledger($customer);

        return response()->json([
            'data' => $ledger['entries'],
            'meta' => ['total' => $ledger['total'], 'shown' => count($ledger['entries'])],
        ]);
    }

    private function withBalance(Customer $customer): Customer
    {
        return Customer::withTrashed()->withBalance()->findOrFail($customer->id);
    }
}
