<?php

namespace Tests\Feature;

use App\Http\Controllers\AuthController;
use App\Models\Store;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class GoogleTrialAuthTest extends TestCase
{
    use RefreshDatabase;

    private function mockGooglePayload(string $email, string $name, string $sub): void
    {
        $mock = new class($email, $name, $sub) extends AuthController {
            public function __construct(
                private string $email,
                private string $name,
                private string $sub
            ) {}

            protected function verifyGoogleIdToken(string $idToken): ?array
            {
                if ($idToken === 'invalid') {
                    return null;
                }
                return [
                    'email' => $this->email,
                    'name' => $this->name,
                    'sub' => $this->sub,
                ];
            }
        };

        $this->app->instance(AuthController::class, $mock);
    }

    public function test_new_google_owner_gets_72_hour_trial_and_persists_google_fields(): void
    {
        $this->mockGooglePayload('newgoogle@gmail.com', 'New Google Owner', 'goog-sub-1001');

        $res = $this->postJson('/api/auth/google', ['id_token' => 'valid-token']);
        $res->assertStatus(200)
            ->assertJsonPath('user.email', 'newgoogle@gmail.com')
            ->assertJsonPath('user.has_active_subscription', true)
            ->assertJsonPath('user.subscription_summary.status', 'trial')
            ->assertJsonPath('user.subscription_summary.is_trial', true)
            ->assertJsonPath('user.subscription_summary.has_access', true);

        $user = User::where('email', 'newgoogle@gmail.com')->firstOrFail();
        $this->assertEquals('goog-sub-1001', $user->google_id);
        $this->assertEquals('google', $user->auth_provider);
        $this->assertEquals('owner', $user->role);

        $sub = Subscription::where('user_id', $user->id)->firstOrFail();
        $this->assertEquals('trial', $sub->status);
        $this->assertEquals('basic', $sub->plan);
        $this->assertEquals('monthly', $sub->billing_cycle);
        $this->assertEquals(0, $sub->amount);
        $this->assertEquals('INR', $sub->currency);
        $this->assertNotNull($sub->trial_start_at);
        $this->assertNotNull($sub->trial_ends_at);
        $this->assertEquals(72, (int) round($sub->trial_start_at->diffInHours($sub->trial_ends_at)));
    }

    public function test_repeated_google_login_does_not_create_duplicate_subscriptions(): void
    {
        $this->mockGooglePayload('repeat@gmail.com', 'Repeat Owner', 'goog-sub-1002');

        $this->postJson('/api/auth/google', ['id_token' => 'valid-token'])->assertStatus(200);
        $this->postJson('/api/auth/google', ['id_token' => 'valid-token'])->assertStatus(200);

        $user = User::where('email', 'repeat@gmail.com')->firstOrFail();
        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());
    }

    public function test_existing_owner_without_subscription_history_gets_trial_on_google_login(): void
    {
        $user = User::create([
            'name' => 'Legacy Owner',
            'email' => 'legacyowner@gmail.com',
            'password' => Hash::make('secret123'),
            'role' => 'owner',
        ]);

        // Status is 'none' initially
        $this->assertEquals('none', $user->subscription_summary['status']);
        $this->assertFalse($user->hasActiveSubscriptionOrBypass());

        $this->mockGooglePayload('legacyowner@gmail.com', 'Legacy Owner', 'goog-sub-1003');
        $res = $this->postJson('/api/auth/google', ['id_token' => 'valid-token']);

        $res->assertStatus(200)
            ->assertJsonPath('user.has_active_subscription', true)
            ->assertJsonPath('user.subscription_summary.status', 'trial');

        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());
    }

    public function test_existing_owner_with_expired_trial_is_not_granted_new_trial(): void
    {
        $user = User::create([
            'name' => 'Expired Owner',
            'email' => 'expired@gmail.com',
            'password' => Hash::make('secret123'),
            'role' => 'owner',
        ]);

        Subscription::create([
            'user_id' => $user->id,
            'plan' => 'basic',
            'plan_id' => 'basic',
            'billing_cycle' => 'monthly',
            'amount' => 0,
            'currency' => 'INR',
            'status' => 'expired',
            'subscription_status' => 'expired',
            'trial_start_at' => now()->subDays(5),
            'trial_ends_at' => now()->subDays(2),
            'start_date' => now()->subDays(5),
            'expiry_date' => now()->subDays(2),
        ]);

        $this->mockGooglePayload('expired@gmail.com', 'Expired Owner', 'goog-sub-1004');
        $res = $this->postJson('/api/auth/google', ['id_token' => 'valid-token']);

        $res->assertStatus(200)
            ->assertJsonPath('user.has_active_subscription', false)
            ->assertJsonPath('user.subscription_summary.status', 'expired')
            ->assertJsonPath('user.subscription_summary.is_expired', true);

        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());
    }

    public function test_existing_owner_with_active_paid_subscription_keeps_active_subscription(): void
    {
        $user = User::create([
            'name' => 'Paid Owner',
            'email' => 'paid@gmail.com',
            'password' => Hash::make('secret123'),
            'role' => 'owner',
        ]);

        Subscription::create([
            'user_id' => $user->id,
            'plan' => 'growth',
            'plan_id' => 'growth',
            'billing_cycle' => 'monthly',
            'amount' => 99900,
            'currency' => 'INR',
            'status' => 'active',
            'subscription_status' => 'active',
            'payment_status' => 'paid',
            'subscription_start_at' => now()->subDays(2),
            'subscription_ends_at' => now()->addDays(28),
            'start_date' => now()->subDays(2),
            'expiry_date' => now()->addDays(28),
        ]);

        $this->mockGooglePayload('paid@gmail.com', 'Paid Owner', 'goog-sub-1005');
        $res = $this->postJson('/api/auth/google', ['id_token' => 'valid-token']);

        $res->assertStatus(200)
            ->assertJsonPath('user.has_active_subscription', true)
            ->assertJsonPath('user.subscription_summary.status', 'active')
            ->assertJsonPath('user.subscription_summary.is_paid_active', true);

        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());
    }

    public function test_google_owner_creating_first_store_associates_unassigned_trial(): void
    {
        $this->mockGooglePayload('storeowner@gmail.com', 'Store Owner', 'goog-sub-1006');
        $loginRes = $this->postJson('/api/auth/google', ['id_token' => 'valid-token'])->assertStatus(200);
        $token = $loginRes->json('token');
        $user = User::where('email', 'storeowner@gmail.com')->firstOrFail();

        $sub = Subscription::where('user_id', $user->id)->firstOrFail();
        $this->assertNull($sub->store_id);

        $storeRes = $this->withToken($token)->postJson('/api/stores', [
            'name' => 'My First Google Store',
            'currency' => 'INR',
        ])->assertStatus(201);

        $storeId = $storeRes->json('id');
        $this->assertEquals($storeId, $sub->fresh()->store_id);

        // Creating a second store must NOT overwrite the existing store association
        $this->withToken($token)->postJson('/api/stores', [
            'name' => 'Second Store',
            'currency' => 'INR',
        ])->assertStatus(201);

        $this->assertEquals($storeId, $sub->fresh()->store_id);
    }

    public function test_normal_email_password_registration_grants_72_hour_trial(): void
    {
        $res = $this->postJson('/api/register', [
            'name' => 'Email Owner',
            'email' => 'emailowner@gmail.com',
            'password' => 'password123',
            'store_name' => 'Email Store',
        ])->assertStatus(201);

        $user = User::where('email', 'emailowner@gmail.com')->firstOrFail();
        $store = Store::where('user_id', $user->id)->firstOrFail();
        $sub = Subscription::where('user_id', $user->id)->firstOrFail();

        $this->assertEquals($store->id, $sub->store_id);
        $this->assertEquals('trial', $sub->status);
        $this->assertTrue($res->json('user.has_active_subscription'));
    }

    public function test_google_customer_login_does_not_create_owner_trial(): void
    {
        $this->mockGooglePayload('customer@gmail.com', 'Shopper', 'goog-sub-1007');

        $res = $this->postJson('/api/auth/google', [
            'id_token' => 'valid-token',
            'role' => 'customer',
        ])->assertStatus(200);

        $user = User::where('email', 'customer@gmail.com')->firstOrFail();
        $this->assertEquals('customer', $user->role);
        $this->assertEquals(0, Subscription::where('user_id', $user->id)->count());
        $this->assertEquals('none', $res->json('user.subscription_summary.status'));
    }

    public function test_trial_expires_after_72_hours_via_scheduler_without_affecting_active_paid(): void
    {
        $trialUser = User::factory()->create(['role' => 'owner']);
        $paidUser = User::factory()->create(['role' => 'owner']);

        $trialSub = Subscription::startFreeTrialForUser($trialUser);
        $paidSub = Subscription::create([
            'user_id' => $paidUser->id,
            'plan' => 'pro',
            'plan_id' => 'pro',
            'billing_cycle' => 'monthly',
            'amount' => 149900,
            'currency' => 'INR',
            'status' => 'active',
            'subscription_status' => 'active',
            'subscription_start_at' => now(),
            'subscription_ends_at' => now()->addDays(30),
            'start_date' => now(),
            'expiry_date' => now()->addDays(30),
        ]);

        // Advance time by 72 hours + 1 minute
        Carbon::setTestNow(now()->addHours(72)->addMinute());
        try {
            $this->artisan('subscriptions:expire-elapsed')->assertExitCode(0);

            $this->assertEquals('expired', $trialSub->fresh()->status);
            $this->assertFalse($trialUser->fresh()->hasActiveSubscriptionOrBypass());
            $this->assertEquals('active', $paidSub->fresh()->status);
            $this->assertTrue($paidUser->fresh()->hasActiveSubscriptionOrBypass());
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_existing_active_trial_google_login_preserves_dates_and_allows_dashboard(): void
    {
        $trialStart = now()->subHours(12)->startOfSecond();
        $trialEnd = $trialStart->copy()->addHours(72);

        $user = User::factory()->create([
            'email' => 'activetrial@gmail.com',
            'role' => 'owner',
            'google_id' => 'goog-sub-active-trial',
            'auth_provider' => 'google',
        ]);

        $sub = Subscription::create([
            'user_id' => $user->id,
            'plan' => 'basic',
            'plan_id' => 'basic',
            'billing_cycle' => 'monthly',
            'amount' => 0,
            'currency' => 'INR',
            'status' => 'trial',
            'subscription_status' => 'trial',
            'trial_start_at' => $trialStart,
            'trial_ends_at' => $trialEnd,
            'start_date' => $trialStart,
            'expiry_date' => $trialEnd,
        ]);

        $this->mockGooglePayload('activetrial@gmail.com', 'Active Trial Owner', 'goog-sub-active-trial');

        $res = $this->postJson('/api/auth/google', [
            'id_token' => 'valid-token',
        ])->assertStatus(200);

        $this->assertTrue($res->json('user.has_active_subscription'));
        $this->assertEquals('trial', $res->json('user.subscription_summary.status'));
        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());

        $freshSub = $sub->fresh();
        $this->assertEquals($trialStart->timestamp, $freshSub->trial_start_at->timestamp);
        $this->assertEquals($trialEnd->timestamp, $freshSub->trial_ends_at->timestamp);

        $token = $res->json('token');
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/dashboard')
            ->assertStatus(200);
    }

    public function test_existing_cancelled_subscription_google_login_blocks_dashboard_and_no_new_trial(): void
    {
        $user = User::factory()->create([
            'email' => 'cancelled@gmail.com',
            'role' => 'owner',
            'google_id' => 'goog-sub-cancelled',
            'auth_provider' => 'google',
        ]);

        Subscription::create([
            'user_id' => $user->id,
            'plan' => 'basic',
            'plan_id' => 'basic',
            'billing_cycle' => 'monthly',
            'amount' => 79900,
            'currency' => 'INR',
            'status' => 'cancelled',
            'subscription_status' => 'cancelled',
            'subscription_start_at' => now()->subDays(40),
            'subscription_ends_at' => now()->subDays(10),
            'start_date' => now()->subDays(40),
            'expiry_date' => now()->subDays(10),
        ]);

        $this->mockGooglePayload('cancelled@gmail.com', 'Cancelled Owner', 'goog-sub-cancelled');

        $res = $this->postJson('/api/auth/google', [
            'id_token' => 'valid-token',
        ])->assertStatus(200);

        $this->assertFalse($res->json('user.has_active_subscription'));
        $this->assertEquals('cancelled', $res->json('user.subscription_summary.status'));
        $this->assertFalse($res->json('user.subscription_summary.has_access'));
        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());

        $token = $res->json('token');
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/dashboard')
            ->assertStatus(403)
            ->assertJson([
                'subscription_required' => true,
                'subscription_status' => 'cancelled',
            ]);
    }

    public function test_expired_trial_owner_blocked_from_dashboard_and_restored_after_verified_payment(): void
    {
        $user = User::factory()->create([
            'email' => 'expiredpay@gmail.com',
            'role' => 'owner',
            'google_id' => 'goog-sub-expired-pay',
            'auth_provider' => 'google',
        ]);

        Subscription::create([
            'user_id' => $user->id,
            'plan' => 'basic',
            'plan_id' => 'basic',
            'billing_cycle' => 'monthly',
            'amount' => 0,
            'currency' => 'INR',
            'status' => 'expired',
            'subscription_status' => 'expired',
            'trial_start_at' => now()->subDays(5),
            'trial_ends_at' => now()->subDays(2),
            'start_date' => now()->subDays(5),
            'expiry_date' => now()->subDays(2),
        ]);

        $this->mockGooglePayload('expiredpay@gmail.com', 'Expired Owner', 'goog-sub-expired-pay');

        $loginRes = $this->postJson('/api/auth/google', [
            'id_token' => 'valid-token',
        ])->assertStatus(200);

        $this->assertFalse($loginRes->json('user.has_active_subscription'));
        $this->assertEquals('expired', $loginRes->json('user.subscription_summary.status'));
        $this->assertTrue($loginRes->json('user.subscription_summary.is_expired'));

        $token = $loginRes->json('token');

        // Dashboard is blocked while expired
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/dashboard')
            ->assertStatus(403)
            ->assertJson([
                'subscription_required' => true,
                'is_expired' => true,
            ]);

        // Create pending Razorpay order record and test signature verification
        $activeSecret = (string) env('RAZORPAY_KEY_SECRET');

        $pendingOrder = Subscription::create([
            'user_id' => $user->id,
            'plan' => 'growth',
            'plan_id' => 'growth',
            'billing_cycle' => 'monthly',
            'amount' => 99900,
            'currency' => 'INR',
            'status' => 'pending',
            'subscription_status' => 'pending',
            'payment_status' => 'created',
            'razorpay_order_id' => 'order_test_123',
        ]);

        // Invalid signature must fail and keep dashboard blocked
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/subscriptions/verify', [
                'razorpay_order_id' => 'order_test_123',
                'razorpay_payment_id' => 'pay_test_123',
                'razorpay_signature' => 'invalid_sig',
            ])
            ->assertStatus(400)
            ->assertJson(['success' => false]);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/dashboard')
            ->assertStatus(403);

        // Reset pending status for valid verification test by using a fresh pending order
        $pendingOrderValid = Subscription::create([
            'user_id' => $user->id,
            'plan' => 'growth',
            'plan_id' => 'growth',
            'billing_cycle' => 'monthly',
            'amount' => 99900,
            'currency' => 'INR',
            'status' => 'pending',
            'subscription_status' => 'pending',
            'payment_status' => 'created',
            'razorpay_order_id' => 'order_test_valid_123',
        ]);

        $validSignature = hash_hmac('sha256', 'order_test_valid_123|pay_test_valid_123', $activeSecret);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/subscriptions/verify', [
                'razorpay_order_id' => 'order_test_valid_123',
                'razorpay_payment_id' => 'pay_test_valid_123',
                'razorpay_signature' => $validSignature,
            ])
            ->assertStatus(200)
            ->assertJson([
                'success' => true,
                'subscription_summary' => [
                    'status' => 'active',
                    'has_access' => true,
                ],
            ]);

        // Dashboard is immediately restored after verified payment
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/dashboard')
            ->assertStatus(200);
    }

    public function test_existing_owner_with_only_unpaid_cancelled_checkout_gets_72_hour_trial_on_google_login(): void
    {
        $user = User::factory()->create([
            'email' => 'abandoned@gmail.com',
            'role' => 'owner',
            'google_id' => 'goog-sub-abandoned',
            'auth_provider' => 'google',
        ]);

        // Mirrors an unpaid abandoned Razorpay order marked cancelled before any trial or payment
        Subscription::create([
            'user_id' => $user->id,
            'plan' => 'basic',
            'billing_cycle' => 'monthly',
            'amount' => 49900,
            'currency' => 'INR',
            'razorpay_order_id' => 'order_abandoned_1',
            'razorpay_payment_id' => null,
            'status' => 'cancelled',
            'subscription_status' => null,
            'payment_status' => 'pending',
            'start_date' => null,
            'trial_start_at' => null,
            'trial_ends_at' => null,
            'subscription_start_at' => null,
            'subscription_ends_at' => null,
            'expiry_date' => null,
        ]);

        $this->mockGooglePayload('abandoned@gmail.com', 'Abandoned Checkout Owner', 'goog-sub-abandoned');

        $res = $this->postJson('/api/auth/google', [
            'id_token' => 'valid-token',
        ])->assertStatus(200);

        $this->assertTrue($res->json('user.has_active_subscription'));
        $this->assertEquals('trial', $res->json('user.subscription_summary.status'));
        $this->assertTrue($res->json('user.subscription_summary.has_access'));
        $this->assertEquals(1, Subscription::where('user_id', $user->id)->where('status', 'trial')->count());

        $token = $res->json('token');
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/dashboard')
            ->assertStatus(200);

        // Repeated login must not create a second trial
        $this->postJson('/api/auth/google', [
            'id_token' => 'valid-token',
        ])->assertStatus(200);
        $this->assertEquals(1, Subscription::where('user_id', $user->id)->where('status', 'trial')->count());
    }
}

