<?php

namespace Tests\Feature;

use App\Enums\BusinessRole;
use App\Enums\MovementType;
use App\Models\Business;
use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use App\Services\StockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Pelanggan dan kasbon: penjualan kasbon menambah sisa kasbon, batas kasbon, pembayaran
 * (dicicil, tidak melebihi sisa, anti-ganda), pembatalan pembayaran dan nota kasbon,
 * pengarsipan, buku kasbon, hak akses, dan isolasi tenant.
 */
class CustomerKasbonTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    private Product $rice;

    protected function setUp(): void
    {
        parent::setUp();

        // 03.00 UTC = 10.00 WIB, 31 Desember 2026.
        $this->travelTo(Carbon::parse('2026-12-31 03:00:00', 'UTC'));
        $this->business = Business::factory()->create();
        $this->owner = $this->business->owner;
        $this->rice = $this->productWithStock(20, ['purchase_price' => 60000, 'selling_price' => 75000]);
    }

    public function test_owner_manages_customers_and_validation_is_applied(): void
    {
        $token = $this->tokenFor($this->owner);

        $id = $this->withToken($token)
            ->postJson('/api/v1/customers', [
                'name' => 'Bu Sari',
                'phone' => '0812-1111-2222',
                'credit_limit' => 500000,
                'business_id' => Business::factory()->create()->id,
            ])
            ->assertCreated()
            ->assertJsonPath('message', 'Pelanggan berhasil ditambahkan.')
            ->assertJsonPath('data.credit_limit', '500000.00')
            ->assertJsonPath('data.balance', '0.00')
            ->json('data.id');

        $this->assertDatabaseHas('customers', ['id' => $id, 'business_id' => $this->business->id]);

        $this->withToken($token)
            ->putJson("/api/v1/customers/{$id}", ['name' => 'Bu Sari Warung', 'credit_limit' => null])
            ->assertOk()
            ->assertJsonPath('data.name', 'Bu Sari Warung')
            ->assertJsonPath('data.credit_limit', null);

        $this->withToken($token)
            ->postJson('/api/v1/customers', ['name' => '', 'credit_limit' => -1, 'phone' => 'abc'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'credit_limit', 'phone']);
    }

    public function test_staff_can_view_customers_and_receive_payments_but_not_manage(): void
    {
        $customer = $this->customer();
        $this->kasbonSale($customer, 2);
        // Login pemilik dari langkah sebelumnya dilupakan agar request berikut memakai token staf.
        $this->forgetLogin();
        $staffToken = $this->tokenFor($this->createMember($this->business, BusinessRole::Staff));

        $this->withToken($staffToken)->getJson('/api/v1/customers')->assertOk();
        $this->withToken($staffToken)->postJson('/api/v1/customers', ['name' => 'Baru'])->assertForbidden();
        $this->withToken($staffToken)->deleteJson("/api/v1/customers/{$customer->id}")->assertForbidden();

        $paymentId = $this->withToken($staffToken)
            ->postJson("/api/v1/customers/{$customer->id}/payments", $this->paymentPayload(50000))
            ->assertCreated()
            ->json('data.payment.id');

        $this->withToken($staffToken)
            ->postJson("/api/v1/customer-payments/{$paymentId}/cancel", ['reason' => 'Salah catat'])
            ->assertForbidden();
    }

    public function test_kasbon_sale_adds_to_customer_balance_and_paid_sale_does_not(): void
    {
        $customer = $this->customer();

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->salePayload(2, [
                'payment_method' => 'kasbon',
                'customer_id' => $customer->id,
                'customer_name' => 'Nama lain',
            ]))
            ->assertCreated()
            ->assertJsonPath('data.payment_method.value', 'kasbon')
            ->assertJsonPath('data.payment_method.label', 'Kasbon')
            ->assertJsonPath('data.customer.id', $customer->id)
            // Nama di nota mengikuti data pelanggan.
            ->assertJsonPath('data.customer_name', $customer->name);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->salePayload(1))
            ->assertCreated()
            ->assertJsonPath('data.payment_method.value', 'paid')
            ->assertJsonPath('data.customer', null);

        $this->assertBalance($customer, '150000.00');
    }

    public function test_kasbon_sale_requires_an_active_customer_of_this_business(): void
    {
        $token = $this->tokenFor($this->owner);
        $archived = $this->customer();
        $archived->delete();
        $foreign = Customer::factory()->create();

        $this->withToken($token)
            ->postJson('/api/v1/sales', $this->salePayload(1, ['payment_method' => 'kasbon']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['customer_id' => 'Pilih pelanggan untuk penjualan kasbon.']);

        foreach ([$archived, $foreign] as $customer) {
            $this->withToken($token)
                ->postJson('/api/v1/sales', $this->salePayload(1, ['payment_method' => 'kasbon', 'customer_id' => $customer->id]))
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['customer_id' => 'Pelanggan tidak ditemukan atau sudah diarsipkan.']);
        }

        $this->assertSame('20.00', $this->rice->refresh()->current_stock);
    }

    public function test_kasbon_sale_over_the_credit_limit_is_rejected_without_changing_stock(): void
    {
        $customer = $this->customer(['credit_limit' => 200000]);
        $this->kasbonSale($customer, 2);

        $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->salePayload(1, ['payment_method' => 'kasbon', 'customer_id' => $customer->id]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'customer_id' => "Melebihi batas kasbon {$customer->name}. Sisa kasbon menjadi Rp 225.000, batasnya Rp 200.000.",
            ]);

        $this->assertSame('18.00', $this->rice->refresh()->current_stock);
        $this->assertBalance($customer, '150000.00');
    }

    public function test_payments_reduce_balance_and_cannot_exceed_it(): void
    {
        $customer = $this->customer();
        $this->kasbonSale($customer, 2);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson("/api/v1/customers/{$customer->id}/payments", $this->paymentPayload(50000))
            ->assertCreated()
            ->assertJsonPath('message', 'Pembayaran Rp 50.000 tersimpan. Sisa kasbon Rp 100.000.')
            ->assertJsonPath('data.customer.balance', '100000.00');

        $this->withToken($token)
            ->postJson("/api/v1/customers/{$customer->id}/payments", $this->paymentPayload(100000.5))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['amount' => 'Pembayaran melebihi sisa kasbon (Rp 100.000).']);

        $this->withToken($token)
            ->postJson("/api/v1/customers/{$customer->id}/payments", $this->paymentPayload(0, ['payment_date' => '2027-01-01']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['amount', 'payment_date']);

        $this->assertBalance($customer, '100000.00');
    }

    public function test_resending_a_payment_with_the_same_key_does_not_pay_twice(): void
    {
        $customer = $this->customer();
        $this->kasbonSale($customer, 2);
        $token = $this->tokenFor($this->owner);
        $payload = $this->paymentPayload(50000);

        $this->withToken($token)->postJson("/api/v1/customers/{$customer->id}/payments", $payload)->assertCreated();
        $this->withToken($token)
            ->postJson("/api/v1/customers/{$customer->id}/payments", $payload)
            ->assertOk()
            ->assertJsonPath('message', 'Pembayaran ini sudah tersimpan sebelumnya.');

        $this->assertDatabaseCount('customer_payments', 1);
        $this->assertBalance($customer, '100000.00');
    }

    public function test_cancelled_payment_no_longer_reduces_the_balance(): void
    {
        $customer = $this->customer();
        $this->kasbonSale($customer, 2);
        $token = $this->tokenFor($this->owner);
        $paymentId = $this->pay($customer, 50000);

        $this->withToken($token)
            ->postJson("/api/v1/customer-payments/{$paymentId}/cancel", ['reason' => 'Salah catat'])
            ->assertOk()
            ->assertJsonPath('data.is_cancelled', true);

        $this->withToken($token)
            ->postJson("/api/v1/customer-payments/{$paymentId}/cancel", ['reason' => 'Lagi'])
            ->assertConflict();

        $this->assertBalance($customer, '150000.00');
    }

    public function test_cancelling_a_kasbon_sale_is_blocked_while_payments_exceed_the_rest(): void
    {
        $customer = $this->customer();
        $saleId = $this->kasbonSale($customer, 2);
        $paymentId = $this->pay($customer, 150000);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->postJson("/api/v1/sales/{$saleId}/cancel", ['reason' => 'Barang dikembalikan'])
            ->assertUnprocessable()
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'akan lebih Rp 150.000'));

        $this->assertSame('18.00', $this->rice->refresh()->current_stock);

        $this->forgetLogin();
        $this->withToken($token)
            ->postJson("/api/v1/customer-payments/{$paymentId}/cancel", ['reason' => 'Uang dikembalikan'])
            ->assertOk();

        $this->forgetLogin();
        $this->withToken($token)
            ->postJson("/api/v1/sales/{$saleId}/cancel", ['reason' => 'Barang dikembalikan'])
            ->assertOk();

        $this->assertSame('20.00', $this->rice->refresh()->current_stock);
        $this->assertBalance($customer, '0.00');
    }

    public function test_customer_with_balance_cannot_be_archived(): void
    {
        $customer = $this->customer();
        $this->kasbonSale($customer, 2);
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)
            ->deleteJson("/api/v1/customers/{$customer->id}")
            ->assertUnprocessable()
            ->assertJsonPath('message', "{$customer->name} masih punya sisa kasbon Rp 150.000. Lunasi dulu sebelum diarsipkan.");

        $this->pay($customer, 150000);

        $this->forgetLogin();
        $this->withToken($token)->deleteJson("/api/v1/customers/{$customer->id}")->assertOk();
        $this->assertSoftDeleted('customers', ['id' => $customer->id]);

        $this->forgetLogin();
        $this->withToken($token)->postJson("/api/v1/customers/{$customer->id}/restore")->assertOk();
        $this->assertNotSoftDeleted('customers', ['id' => $customer->id]);
    }

    public function test_ledger_lists_kasbon_and_payments_with_running_balance(): void
    {
        $customer = $this->customer();
        $this->kasbonSale($customer, 2, ['sale_date' => '2026-12-29']);
        $this->pay($customer, 50000, ['payment_date' => '2026-12-30']);
        $this->kasbonSale($customer, 1);

        $this->withToken($this->tokenFor($this->owner))
            ->getJson("/api/v1/customers/{$customer->id}/ledger")
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('data.0.type', 'sale')
            ->assertJsonPath('data.0.amount', '75000.00')
            ->assertJsonPath('data.0.balance_after', '175000.00')
            ->assertJsonPath('data.1.type', 'payment')
            ->assertJsonPath('data.1.amount', '-50000.00')
            ->assertJsonPath('data.1.balance_after', '100000.00')
            ->assertJsonPath('data.2.date', '2026-12-29')
            ->assertJsonPath('data.2.balance_after', '150000.00');
    }

    public function test_list_filters_customers_with_balance_and_sums_outstanding_kasbon(): void
    {
        $debtor = $this->customer(['name' => 'Ani']);
        $this->kasbonSale($debtor, 2);
        $this->customer(['name' => 'Budi']);
        // Pelanggan toko lain tidak ikut terlihat maupun terhitung.
        Customer::factory()->create(['name' => 'Toko Lain']);

        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/customers?balance=outstanding')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Ani')
            ->assertJsonPath('data.0.balance', '150000.00')
            ->assertJsonPath('summary.total_outstanding', '150000.00')
            ->assertJsonPath('summary.customer_count', 1);

        $this->forgetLogin();
        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/customers')
            ->assertJsonCount(2, 'data');

        $this->forgetLogin();
        $this->withToken($this->tokenFor($this->owner))
            ->getJson('/api/v1/dashboard')
            ->assertJsonPath('data.kasbon.total_outstanding', '150000.00');
    }

    public function test_customer_of_another_business_is_not_found(): void
    {
        $foreign = Customer::factory()->create();
        $token = $this->tokenFor($this->owner);

        $this->withToken($token)->getJson("/api/v1/customers/{$foreign->id}")->assertNotFound();
        $this->withToken($token)->getJson("/api/v1/customers/{$foreign->id}/ledger")->assertNotFound();
        $this->withToken($token)
            ->postJson("/api/v1/customers/{$foreign->id}/payments", $this->paymentPayload(1000))
            ->assertNotFound();
    }

    private function customer(array $attributes = []): Customer
    {
        return Customer::factory()->for($this->business)->create($attributes);
    }

    /** Produk aktif dengan stok awal yang dicatat lewat StockService. */
    private function productWithStock(int|float $stock, array $attributes = []): Product
    {
        $product = Product::factory()->for($this->business)->create($attributes);

        app(StockService::class)->record($product, MovementType::Initial, $stock, [
            'created_by' => $this->owner->id,
        ]);

        return $product->refresh();
    }

    private function salePayload(int $quantity, array $overrides = []): array
    {
        return [
            'sale_date' => '2026-12-31',
            'items' => [['product_id' => $this->rice->id, 'quantity' => $quantity, 'unit_price' => 75000]],
            'idempotency_key' => (string) Str::uuid(),
            ...$overrides,
        ];
    }

    /** Nota kasbon beras Rp 75.000 per karung; mengembalikan id nota. */
    private function kasbonSale(Customer $customer, int $quantity, array $overrides = []): int
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($this->owner))
            ->postJson('/api/v1/sales', $this->salePayload($quantity, [
                'payment_method' => 'kasbon',
                'customer_id' => $customer->id,
                ...$overrides,
            ]))
            ->assertCreated()
            ->json('data.id');
    }

    private function paymentPayload(int|float $amount, array $overrides = []): array
    {
        return [
            'amount' => $amount,
            'payment_date' => '2026-12-31',
            'notes' => null,
            'idempotency_key' => (string) Str::uuid(),
            ...$overrides,
        ];
    }

    private function pay(Customer $customer, int|float $amount, array $overrides = []): int
    {
        $this->forgetLogin();

        return $this->withToken($this->tokenFor($this->owner))
            ->postJson("/api/v1/customers/{$customer->id}/payments", $this->paymentPayload($amount, $overrides))
            ->assertCreated()
            ->json('data.payment.id');
    }

    private function assertBalance(Customer $customer, string $expected): void
    {
        $this->forgetLogin();

        $this->withToken($this->tokenFor($this->owner))
            ->getJson("/api/v1/customers/{$customer->id}")
            ->assertOk()
            ->assertJsonPath('data.balance', $expected);
    }
}
