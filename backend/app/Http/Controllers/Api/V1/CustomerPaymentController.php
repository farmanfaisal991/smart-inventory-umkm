<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\CustomerPaymentRequest;
use App\Http\Resources\CustomerPaymentResource;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Services\ActivityLogger;
use App\Services\KasbonService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Pembayaran kasbon pelanggan. Aturan sisa kasbon ada di KasbonService.
 */
class CustomerPaymentController extends Controller
{
    /**
     * POST /api/v1/customers/{customer}/payments
     *
     * Kiriman ulang dengan idempotency_key yang sama mendapat pembayaran yang sudah ada (status 200)
     * tanpa mengurangi sisa kasbon lagi.
     */
    public function store(CustomerPaymentRequest $request, Customer $customer, KasbonService $kasbon): JsonResponse
    {
        $payment = $kasbon->recordPayment($customer, $request->paymentData(), $request->validated('idempotency_key'));
        $updated = Customer::query()->withBalance()->findOrFail($customer->id);
        $data = [
            'payment' => new CustomerPaymentResource($payment),
            'customer' => new CustomerResource($updated),
        ];

        if (! $payment->wasRecentlyCreated) {
            return response()->json([
                'message' => 'Pembayaran ini sudah tersimpan sebelumnya.',
                'data' => $data,
            ]);
        }

        $amount = KasbonService::rupiah($payment->amount);

        ActivityLogger::log('kasbon.payment_recorded', "Mencatat pembayaran kasbon {$customer->name} {$amount}", $payment);

        return response()->json([
            'message' => "Pembayaran {$amount} tersimpan. Sisa kasbon ".KasbonService::rupiah($updated->balance).'.',
            'data' => $data,
        ], 201);
    }

    /**
     * POST /api/v1/customer-payments/{customerPayment}/cancel
     *
     * Khusus izin kasbon.cancel (middleware route). Alasan wajib; sisa kasbon bertambah kembali.
     */
    public function cancel(Request $request, CustomerPayment $customerPayment, KasbonService $kasbon): JsonResponse
    {
        $data = $request->validate(
            ['reason' => ['required', 'string', 'max:255']],
            [],
            ['reason' => 'alasan pembatalan'],
        );

        $payment = $kasbon->cancelPayment($customerPayment, $data['reason']);
        $customer = $payment->customer;

        ActivityLogger::log(
            'kasbon.payment_cancelled',
            "Membatalkan pembayaran kasbon {$customer->name} ".KasbonService::rupiah($payment->amount),
            $payment,
            ['reason' => $payment->cancel_reason],
        );

        return response()->json([
            'message' => 'Pembayaran berhasil dibatalkan. Sisa kasbon bertambah kembali.',
            'data' => new CustomerPaymentResource($payment),
        ]);
    }
}
