<?php

namespace Tests\Feature;

use App\Http\Controllers\SubscriptionController;
use App\Models\Product;
use App\Models\Store;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Mockery;
use Razorpay\Api\Api;
use Razorpay\Api\Errors\SignatureVerificationError;
use Tests\TestCase;

class SubscriptionAndTrialTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_store_owner_receives_72_hour_free_trial_and_dashboard_access(): void
    {
        $res = $this->postJson('/api/register', [
            'name' => 'Trial Owner',
            'email' => 'trialowner@gmail.com',
            'password' => 'secret123',
            'role' => 'owner',
            'store_name' => 'Trial Store',
        ]);

        $res->assertStatus(201);
        $token = $res->json('token');
        $user = User::where('email', 'trialowner@gmail.com')->firstOrFail();

        $sub = Subscription::where('user_id', $user->id)->firstOrFail();
        $this->assertEquals('trial', $sub->status);
        $this->assertEquals('trial', $sub->subscription_status);
        $this->assertEquals('monthly', $sub->billing_cycle);
        $this->assertEquals(72, (int) round($sub->trial_start_at->diffInHours($sub->trial_ends_at)));

        // Access protected dashboard during trial
        $this->withToken($token)
            ->getJson('/api/dashboard')
            ->assertOk();

        // Check /me summary
        $me = $this->withToken($token)->getJson('/api/me')->assertOk();
        $me->assertJsonPath('subscription_summary.is_trial', true);
        $me->assertJsonPath('subscription_summary.has_access', true);
    }

    public function test_expired_trial_blocks_dashboard_and_apis_while_preserving_data(): void
    {
        $user = User::factory()->create(['role' => 'owner', 'email' => 'expiredowner@gmail.com']);
        $store = Store::create([
            'user_id' => $user->id,
            'name' => 'Preserved Store',
            'slug' => 'preserved-store',
            'currency' => 'INR',
            'status' => 'Active',
        ]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Preserved Product',
            'slug' => 'preserved-product',
            'sku' => 'PRES-1',
            'price' => 499,
            'stock_quantity' => 10,
            'status' => 'In Stock',
            'is_active' => true,
        ]);

        Subscription::startFreeTrialForUser($user, $store->id);

        // Travel 73 hours into the future
        $this->travel(73)->hours();

        // Protected dashboard & store mutation endpoints must return 403
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/dashboard')
            ->assertStatus(403)
            ->assertJsonPath('subscription_required', true)
            ->assertJsonPath('is_expired', true);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/stores', ['name' => 'Blocked Store'])
            ->assertStatus(403)
            ->assertJsonPath('subscription_required', true);

        // Subscription status & plans remain accessible
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/subscriptions/status')
            ->assertOk()
            ->assertJsonPath('status', 'expired')
            ->assertJsonPath('is_expired', true);

        $this->getJson('/api/subscriptions/plans')
            ->assertOk()
            ->assertJsonPath('billing_cycle', 'monthly')
            ->assertJsonPath('plans.0.price_inr', 799)
            ->assertJsonPath('plans.1.price_inr', 999)
            ->assertJsonPath('plans.2.price_inr', 1999);

        // Store and product data are completely preserved
        $this->assertDatabaseHas('stores', ['id' => $store->id, 'name' => 'Preserved Store']);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'name' => 'Preserved Product']);
        $this->assertDatabaseHas('subscriptions', ['user_id' => $user->id, 'status' => 'expired']);
    }

    public function test_yearly_billing_cycle_is_rejected_and_monthly_payment_restores_access(): void
    {
        $user = User::factory()->create(['role' => 'owner', 'email' => 'buyer@gmail.com']);
        $trial = Subscription::startFreeTrialForUser($user);
        $trial->update([
            'status' => 'expired',
            'subscription_status' => 'expired',
            'trial_ends_at' => now()->subHour(),
            'expiry_date' => now()->subHour(),
        ]);

        // Mock Razorpay API for monthly Basic ₹799 order + verification
        $mockOrder = Mockery::mock();
        $mockOrder->shouldReceive('create')
            ->once()
            ->withArgs(fn ($data) => $data['amount'] === 79900 && $data['currency'] === 'INR')
            ->andReturn(['id' => 'order_test_basic_799']);

        $mockUtility = Mockery::mock();
        $mockUtility->shouldReceive('verifyPaymentSignature')
            ->once()
            ->andReturnNull();

        $mockApi = new class($mockOrder, $mockUtility) extends Api {
            public $order;
            public $utility;
            public function __construct($order, $utility)
            {
                $this->order = $order;
                $this->utility = $utility;
            }
            public function __get($name)
            {
                return $this->{$name};
            }
        };

        $this->app->instance(SubscriptionController::class, new class($mockApi) extends SubscriptionController {
            public function __construct(private Api $mock) {}
            protected function makeRazorpayApi(): Api { return $this->mock; }
        });

        // Yearly billing cycle is rejected
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/subscriptions/order', [
                'plan' => 'basic',
                'billing_cycle' => 'yearly',
            ])
            ->assertStatus(422);

        $orderRes = $this->actingAs($user, 'sanctum')
            ->postJson('/api/subscriptions/order', ['plan' => 'basic'])
            ->assertOk()
            ->assertJsonPath('amount', 79900)
            ->assertJsonPath('billing_cycle', 'monthly');

        $verifyRes = $this->actingAs($user, 'sanctum')
            ->postJson('/api/subscriptions/verify', [
                'razorpay_order_id' => $orderRes->json('order_id'),
                'razorpay_payment_id' => 'pay_test_799',
                'razorpay_signature' => 'valid_sig',
            ])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('subscription_summary.is_paid_active', true)
            ->assertJsonPath('subscription_summary.plan', 'basic');

        // Dashboard access is immediately restored
        $this->actingAs($user->fresh(), 'sanctum')
            ->getJson('/api/dashboard')
            ->assertOk();

        // Duplicate payment verification is idempotent
        $this->actingAs($user->fresh(), 'sanctum')
            ->postJson('/api/subscriptions/verify', [
                'razorpay_order_id' => $orderRes->json('order_id'),
                'razorpay_payment_id' => 'pay_test_799',
                'razorpay_signature' => 'valid_sig',
            ])
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_failed_payment_signature_does_not_activate_subscription(): void
    {
        $user = User::factory()->create(['role' => 'owner', 'email' => 'failpay@gmail.com']);

        Subscription::create([
            'user_id' => $user->id,
            'plan' => 'growth',
            'plan_id' => 'growth',
            'billing_cycle' => 'monthly',
            'amount' => 99900,
            'currency' => 'INR',
            'razorpay_order_id' => 'order_fail_999',
            'status' => 'pending',
            'subscription_status' => 'pending',
            'payment_status' => 'pending',
        ]);

        $mockUtility = Mockery::mock();
        $mockUtility->shouldReceive('verifyPaymentSignature')
            ->once()
            ->andThrow(new SignatureVerificationError('Invalid signature', 400));

        $mockApi = new class($mockUtility) extends Api {
            public $utility;
            public function __construct($utility)
            {
                $this->utility = $utility;
            }
            public function __get($name)
            {
                return $this->{$name};
            }
        };

        $this->app->instance(SubscriptionController::class, new class($mockApi) extends SubscriptionController {
            public function __construct(private Api $mock) {}
            protected function makeRazorpayApi(): Api { return $this->mock; }
        });

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/subscriptions/verify', [
                'razorpay_order_id' => 'order_fail_999',
                'razorpay_payment_id' => 'pay_bad',
                'razorpay_signature' => 'bad_sig',
            ])
            ->assertStatus(400)
            ->assertJsonPath('success', false);

        $this->assertDatabaseHas('subscriptions', [
            'razorpay_order_id' => 'order_fail_999',
            'status' => 'failed',
            'payment_status' => 'failed',
        ]);

        $this->actingAs($user->fresh(), 'sanctum')
            ->getJson('/api/dashboard')
            ->assertStatus(403);
    }

    public function test_expired_paid_subscription_is_blocked_and_legacy_active_is_preserved(): void
    {
        $expiredPaidUser = User::factory()->create(['role' => 'owner', 'email' => 'exppaid@gmail.com']);
        Subscription::create([
            'user_id' => $expiredPaidUser->id,
            'plan' => 'pro',
            'plan_id' => 'pro',
            'billing_cycle' => 'monthly',
            'amount' => 199900,
            'currency' => 'INR',
            'status' => 'active',
            'subscription_status' => 'active',
            'payment_status' => 'paid',
            'start_date' => now()->subMonth()->subDay(),
            'expiry_date' => now()->subDay(),
            'subscription_start_at' => now()->subMonth()->subDay(),
            'subscription_ends_at' => now()->subDay(),
        ]);

        $this->actingAs($expiredPaidUser, 'sanctum')
            ->getJson('/api/dashboard')
            ->assertStatus(403)
            ->assertJsonPath('subscription_required', true);

        // Existing legacy active yearly subscription continues to work until expiry
        $legacyUser = User::factory()->create(['role' => 'owner', 'email' => 'legacy@gmail.com']);
        Subscription::create([
            'user_id' => $legacyUser->id,
            'plan' => 'growth',
            'billing_cycle' => 'yearly',
            'amount' => 999900,
            'currency' => 'INR',
            'status' => 'active',
            'start_date' => now()->subMonth(),
            'expiry_date' => now()->addMonths(11),
        ]);

        $this->actingAs($legacyUser, 'sanctum')
            ->getJson('/api/dashboard')
            ->assertOk();
    }

    public function test_scheduled_command_idempotently_expires_elapsed_trials(): void
    {
        $user = User::factory()->create(['role' => 'owner', 'email' => 'cronuser@gmail.com']);
        $sub = Subscription::startFreeTrialForUser($user);
        $sub->update([
            'trial_ends_at' => now()->subMinutes(5),
            'expiry_date' => now()->subMinutes(5),
        ]);

        Artisan::call('subscriptions:expire-elapsed');
        $this->assertDatabaseHas('subscriptions', ['id' => $sub->id, 'status' => 'expired', 'subscription_status' => 'expired']);

        // Running again is idempotent
        Artisan::call('subscriptions:expire-elapsed');
        $this->assertDatabaseHas('subscriptions', ['id' => $sub->id, 'status' => 'expired', 'subscription_status' => 'expired']);
    }
}

