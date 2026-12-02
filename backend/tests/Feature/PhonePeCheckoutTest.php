<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PhonePeCheckoutTest extends TestCase
{
    use RefreshDatabase;

    private function setUpPhonePeConfig(): void
    {
        config([
            'services.phonepe.env' => 'UAT',
            'services.phonepe.client_id' => 'TEST_CLIENT_ID',
            'services.phonepe.client_secret' => 'TEST_CLIENT_SECRET',
            'services.phonepe.client_version' => '1',
            'services.phonepe.webhook_username' => 'webhook_user',
            'services.phonepe.webhook_password' => 'webhook_pass',
            'services.phonepe.frontend_url' => 'http://localhost:5173',
        ]);
    }

    private function createAmioraStoreWithProducts(): array
    {
        $owner = User::factory()->create();
        $amiora = Store::create([
            'user_id' => $owner->id,
            'name' => 'Amiora',
            'slug' => 'amiora',
            'subdomain' => 'amiora',
            'category' => 'Coconut Products',
            'currency' => 'INR (₹)',
            'status' => 'Active',
        ]);

        $otherStore = Store::create([
            'user_id' => $owner->id,
            'name' => 'Other Store',
            'slug' => 'other-store',
            'subdomain' => 'other',
            'category' => 'General',
            'currency' => 'INR (₹)',
            'status' => 'Active',
        ]);

        $p1 = Product::create([
            'store_id' => $amiora->id,
            'name' => 'Virgin Coconut Oil',
            'slug' => 'virgin-coconut-oil',
            'sku' => 'VCO-500',
            'price' => 400.00,
            'stock_quantity' => 10,
            'status' => 'In Stock',
            'is_active' => true,
        ]);

        $p2 = Product::create([
            'store_id' => $amiora->id,
            'name' => 'Desiccated Coconut',
            'slug' => 'desiccated-coconut',
            'sku' => 'DC-500',
            'price' => 200.00,
            'stock_quantity' => 8,
            'status' => 'In Stock',
            'is_active' => true,
        ]);

        return [$amiora, $otherStore, $p1, $p2];
    }

    public function test_phonepe_rejects_non_cocoamiora_store(): void
    {
        $this->setUpPhonePeConfig();
        [, $otherStore, $p1] = $this->createAmioraStoreWithProducts();

        $res = $this->postJson('/api/payments/phonepe/initiate', [
            'store_id' => $otherStore->id,
            'customer_name' => 'Test User',
            'customer_phone' => '9876543210',
            'shipping_address' => '123 Test St, Kochi - 682001',
            'items' => [['product_id' => $p1->id, 'quantity' => 1]],
        ]);

        $res->assertStatus(403);
    }

    public function test_initiate_verify_and_idempotent_status_check(): void
    {
        $this->setUpPhonePeConfig();
        [$amiora, , $p1, $p2] = $this->createAmioraStoreWithProducts();

        Http::fake([
            'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token' => Http::response([
                'access_token' => 'fake_oauth_token',
                'expires_at' => time() + 3600,
            ], 200),
            'https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay' => Http::response([
                'orderId' => 'OMO_TEST_001',
                'state' => 'PENDING',
                'redirectUrl' => 'https://mercury-uat.phonepe.com/transact/pg?token=abc',
            ], 200),
        ]);

        // 1*400 + 2*200 = 800 subtotal; 5% tax = 40; total = 840.00 (84000 paise)
        $initRes = $this->postJson('/api/payments/phonepe/initiate', [
            'store_id' => $amiora->id,
            'customer_name' => 'Asha Nair',
            'customer_email' => 'asha@example.com',
            'customer_phone' => '9876543210',
            'shipping_address' => 'MG Road, Ernakulam - 682016',
            'items' => [
                ['product_id' => $p1->id, 'quantity' => 1],
                ['product_id' => $p2->id, 'quantity' => 2],
            ],
        ]);

        $initRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('amount', 840)
            ->assertJsonPath('amount_paise', 84000);

        $merchantOrderId = $initRes->json('merchant_order_id');
        $order = Order::where('merchant_order_id', $merchantOrderId)->firstOrFail();
        $this->assertEquals('PENDING', $order->payment_status);
        $this->assertEquals('PhonePe', $order->payment_gateway);
        // Stock must NOT be deducted before payment verification
        $this->assertEquals(10, $p1->fresh()->stock_quantity);
        $this->assertEquals(8, $p2->fresh()->stock_quantity);

        // Now simulate PhonePe reporting COMPLETED for 84000 paise
        Http::fake([
            "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order/{$merchantOrderId}/status*" => Http::response([
                'orderId' => 'OMO_TEST_001',
                'state' => 'COMPLETED',
                'amount' => 84000,
                'paymentDetails' => [
                    ['paymentMode' => 'UPI_INTENT', 'transactionId' => 'TXN_PP_999', 'state' => 'COMPLETED', 'amount' => 84000],
                ],
            ], 200),
        ]);

        $statusRes = $this->getJson("/api/payments/phonepe/status/{$merchantOrderId}");
        $statusRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('payment_status', 'PAID')
            ->assertJsonPath('phonepe_transaction_id', 'TXN_PP_999');

        // Stock deducted once
        $this->assertEquals(9, $p1->fresh()->stock_quantity);
        $this->assertEquals(6, $p2->fresh()->stock_quantity);

        // Refresh / duplicate status check must NOT deduct stock again
        $refreshRes = $this->getJson("/api/payments/phonepe/status/{$merchantOrderId}");
        $refreshRes->assertStatus(200)->assertJsonPath('payment_status', 'PAID');
        $this->assertEquals(9, $p1->fresh()->stock_quantity);
        $this->assertEquals(6, $p2->fresh()->stock_quantity);
    }

    public function test_failed_payment_and_retry_without_duplicate_order(): void
    {
        $this->setUpPhonePeConfig();
        [$amiora, , $p1] = $this->createAmioraStoreWithProducts();

        Http::fake([
            'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token' => Http::response([
                'access_token' => 'fake_oauth_token',
                'expires_at' => time() + 3600,
            ], 200),
            'https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay' => Http::response([
                'orderId' => 'OMO_TEST_FAIL',
                'state' => 'PENDING',
                'redirectUrl' => 'https://mercury-uat.phonepe.com/transact/pg?token=fail',
            ], 200),
        ]);

        $initRes = $this->postJson('/api/payments/phonepe/initiate', [
            'store_id' => $amiora->id,
            'customer_name' => 'Rahul Menon',
            'customer_phone' => '9876500000',
            'shipping_address' => 'Kochi - 682001',
            'items' => [['product_id' => $p1->id, 'quantity' => 1]],
        ]);
        $initRes->assertStatus(200);
        $merchantOrderId = $initRes->json('merchant_order_id');
        $orderId = $initRes->json('order_id');

        Http::fake([
            "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order/{$merchantOrderId}/status*" => Http::response([
                'orderId' => 'OMO_TEST_FAIL',
                'state' => 'FAILED',
                'amount' => 42000,
                'errorCode' => 'PAYMENT_DECLINED',
            ], 200),
        ]);

        $statusRes = $this->getJson("/api/payments/phonepe/status/{$merchantOrderId}");
        $statusRes->assertStatus(200)
            ->assertJsonPath('success', false)
            ->assertJsonPath('payment_status', 'FAILED');

        $order = Order::findOrFail($orderId);
        $this->assertEquals('Pending', $order->status); // Not auto-cancelled
        $this->assertEquals(10, $p1->fresh()->stock_quantity);

        // Retry on the same orderId without creating a duplicate order
        Http::fake([
            'https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay' => Http::response([
                'orderId' => 'OMO_TEST_RETRY',
                'state' => 'PENDING',
                'redirectUrl' => 'https://mercury-uat.phonepe.com/transact/pg?token=retry',
            ], 200),
        ]);

        $retryRes = $this->postJson('/api/payments/phonepe/initiate', [
            'store_id' => $amiora->id,
            'order_id' => $orderId,
        ]);
        $retryRes->assertStatus(200)->assertJsonPath('order_id', $orderId);
        $this->assertEquals(1, Order::count());
    }

    public function test_webhook_auth_and_idempotency(): void
    {
        $this->setUpPhonePeConfig();
        [$amiora, , $p1] = $this->createAmioraStoreWithProducts();

        $order = Order::create([
            'order_number' => '#ORD-1001',
            'store_id' => $amiora->id,
            'customer_name' => 'Webhook User',
            'customer_email' => 'wh@example.com',
            'subtotal' => 400.00,
            'tax' => 20.00,
            'total_amount' => 420.00,
            'status' => 'Pending',
            'payment_status' => 'PENDING',
            'payment_method' => 'phonepe',
            'payment_gateway' => 'PhonePe',
            'merchant_order_id' => 'AMIORA_WH_001',
        ]);
        $order->items()->create([
            'product_id' => $p1->id,
            'product_name' => $p1->name,
            'quantity' => 2,
            'price' => 400.00,
            'subtotal' => 800.00,
        ]);

        $payload = [
            'event' => 'checkout.order.completed',
            'payload' => [
                'orderId' => 'OMO_WH_001',
                'merchantOrderId' => 'AMIORA_WH_001',
                'state' => 'COMPLETED',
                'amount' => 42000,
                'paymentDetails' => [
                    ['paymentMode' => 'UPI_QR', 'transactionId' => 'TXN_WH_777', 'state' => 'COMPLETED', 'amount' => 42000],
                ],
            ],
        ];

        // Unauthorized webhook rejected
        $this->postJson('/api/webhooks/phonepe', $payload, ['Authorization' => 'bad_hash'])
            ->assertStatus(401);

        $validAuth = hash('sha256', 'webhook_user:webhook_pass');

        // First webhook succeeds and deducts stock once
        $this->postJson('/api/webhooks/phonepe', $payload, ['Authorization' => $validAuth])
            ->assertStatus(200);

        $this->assertEquals('PAID', $order->fresh()->payment_status);
        $this->assertEquals('TXN_WH_777', $order->fresh()->phonepe_transaction_id);
        $this->assertEquals(8, $p1->fresh()->stock_quantity);

        // Duplicate webhook is idempotent
        $this->postJson('/api/webhooks/phonepe', $payload, ['Authorization' => $validAuth])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Already processed');
        $this->assertEquals(8, $p1->fresh()->stock_quantity);
    }
}

