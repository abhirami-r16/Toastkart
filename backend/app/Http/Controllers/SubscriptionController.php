<?php

namespace App\Http\Controllers;

use App\Models\Subscription;
use Illuminate\Http\Request;
use Razorpay\Api\Api;
use Razorpay\Api\Errors\SignatureVerificationError;

class SubscriptionController extends Controller
{
    public function index(Request $request)
    {
        $subscriptions = Subscription::with('user:id,name,email')
            ->whereNotIn('status', ['pending', 'failed'])
            ->orderBy('id', 'desc')
            ->get();

        return response()->json($subscriptions);
    }

    public function plans()
    {
        return response()->json([
            'currency' => 'INR',
            'billing_cycle' => 'monthly',
            'trial_hours' => Subscription::TRIAL_HOURS,
            'plans' => array_values(Subscription::MONTHLY_PLANS),
        ]);
    }

    public function status(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        return response()->json($user->subscription_summary);
    }

    public function createOrder(Request $request)
    {
        $fields = $request->validate([
            'plan' => 'required|string|in:basic,growth,pro',
            'billing_cycle' => 'nullable|string|in:monthly',
            'store_id' => 'nullable|integer',
        ]);

        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $plan = $fields['plan'];
        $planConfig = Subscription::MONTHLY_PLANS[$plan];
        $amountInPaise = $planConfig['amount_paise'];
        $storeId = $fields['store_id'] ?? $user->stores()->value('id');

        try {
            $api = $this->makeRazorpayApi();

            $orderData = [
                'receipt'         => 'rcptid_' . $user->id . '_' . time(),
                'amount'          => $amountInPaise,
                'currency'        => 'INR',
                'payment_capture' => 1,
            ];

            $razorpayOrder = $api->order->create($orderData);

            $subscription = Subscription::create([
                'user_id' => $user->id,
                'store_id' => $storeId,
                'plan' => $plan,
                'plan_id' => $plan,
                'billing_cycle' => 'monthly',
                'amount' => $amountInPaise,
                'currency' => 'INR',
                'razorpay_order_id' => $razorpayOrder['id'],
                'status' => 'pending',
                'subscription_status' => 'pending',
                'payment_status' => 'pending',
                'payment_mode' => 'manual',
            ]);

            return response()->json([
                'success' => true,
                'order_id' => $razorpayOrder['id'],
                'amount' => $amountInPaise,
                'currency' => 'INR',
                'plan' => $plan,
                'billing_cycle' => 'monthly',
                'subscription_id' => $subscription->id,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create payment order. ' . $e->getMessage(),
            ], 500);
        }
    }

    public function verifyPayment(Request $request)
    {
        $fields = $request->validate([
            'razorpay_order_id' => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        // Prevent duplicate payment processing
        $duplicatePayment = Subscription::where('razorpay_payment_id', $fields['razorpay_payment_id'])
            ->where('status', 'active')
            ->first();

        if ($duplicatePayment) {
            if ($duplicatePayment->user_id !== $user->id) {
                return response()->json(['success' => false, 'message' => 'Duplicate payment ID.'], 400);
            }
            return response()->json([
                'success' => true,
                'message' => 'Payment already verified. Subscription is active.',
                'subscription_summary' => $user->fresh()->subscription_summary,
            ]);
        }

        $subscription = Subscription::where('razorpay_order_id', $fields['razorpay_order_id'])
            ->where('user_id', $user->id)
            ->first();

        if (!$subscription) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired order.',
            ], 400);
        }

        if ($subscription->status === 'active') {
            return response()->json([
                'success' => true,
                'message' => 'Payment already verified. Subscription is active.',
                'subscription_summary' => $user->fresh()->subscription_summary,
            ]);
        }

        if ($subscription->status !== 'pending') {
            return response()->json([
                'success' => false,
                'message' => 'Order is no longer pending.',
            ], 400);
        }

        try {
            $api = $this->makeRazorpayApi();
            $attributes = [
                'razorpay_order_id' => $fields['razorpay_order_id'],
                'razorpay_payment_id' => $fields['razorpay_payment_id'],
                'razorpay_signature' => $fields['razorpay_signature'],
            ];

            $api->utility->verifyPaymentSignature($attributes);

            $this->activateSubscription($subscription, $fields['razorpay_payment_id'], $fields['razorpay_signature'], false);

            return response()->json([
                'success' => true,
                'message' => 'Payment verified successfully. Subscription active.',
                'subscription_summary' => $user->fresh()->subscription_summary,
            ]);
        } catch (SignatureVerificationError $e) {
            $subscription->update([
                'status' => 'failed',
                'subscription_status' => 'failed',
                'payment_status' => 'failed',
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Invalid payment signature.',
            ], 400);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed. ' . $e->getMessage(),
            ], 500);
        }
    }

    public function createAutoPay(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $subscription = null;

        if ($request->has('plan')) {
            $fields = $request->validate([
                'plan' => 'required|string|in:basic,growth,pro',
                'billing_cycle' => 'nullable|string|in:monthly',
                'store_id' => 'nullable|integer',
            ]);

            $plan = $fields['plan'];
            $planConfig = Subscription::MONTHLY_PLANS[$plan];
            $amountInPaise = $planConfig['amount_paise'];
            $storeId = $fields['store_id'] ?? $user->stores()->value('id');

            $subscription = Subscription::create([
                'user_id' => $user->id,
                'store_id' => $storeId,
                'plan' => $plan,
                'plan_id' => $plan,
                'billing_cycle' => 'monthly',
                'amount' => $amountInPaise,
                'currency' => 'INR',
                'status' => 'pending',
                'subscription_status' => 'pending',
                'payment_status' => 'pending',
                'autopay_enabled' => false,
            ]);
        } else {
            $subscription = Subscription::where('user_id', $user->id)
                ->where('status', 'active')
                ->orderBy('id', 'desc')
                ->first();

            if (!$subscription) {
                return response()->json(['success' => false, 'message' => 'No active subscription found to enable AutoPay.'], 400);
            }

            if ($subscription->autopay_enabled) {
                return response()->json(['success' => false, 'message' => 'AutoPay is already enabled.'], 400);
            }
        }

        $planKey = strtolower($subscription->plan_id ?: $subscription->plan);
        $planConfig = Subscription::MONTHLY_PLANS[$planKey] ?? null;
        $razorpayPlanId = $planConfig ? env($planConfig['env_key']) : null;

        if (!$razorpayPlanId) {
            return response()->json(['success' => false, 'message' => 'Monthly AutoPay plan configuration is missing for this plan.'], 400);
        }

        try {
            $api = $this->makeRazorpayApi();

            $subscriptionData = [
                'plan_id'         => $razorpayPlanId,
                'customer_notify' => 1,
                'total_count'     => 120,
            ];

            if ($subscription->status === 'active' && $subscription->expiry_date && $subscription->expiry_date->isFuture()) {
                $hoursUntilExpiry = now()->diffInHours($subscription->expiry_date, false);

                if ($hoursUntilExpiry < 24) {
                    return response()->json([
                        'success' => false,
                        'message' => 'AutoPay cannot be enabled this close to your next billing date. Please continue with manual payment for this billing cycle.',
                    ], 400);
                }

                $subscriptionData['start_at'] = $subscription->expiry_date->timestamp;
            }

            $razorpaySubscription = $api->subscription->create($subscriptionData);

            $subscription->update([
                'razorpay_subscription_id' => $razorpaySubscription['id'],
                'razorpay_plan_id' => $razorpayPlanId,
                'billing_status' => 'pending_authorization',
            ]);

            return response()->json([
                'success' => true,
                'subscription_id' => $razorpaySubscription['id'],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to initialize AutoPay. ' . $e->getMessage(),
            ], 500);
        }
    }

    public function verifyAutoPay(Request $request)
    {
        $fields = $request->validate([
            'razorpay_payment_id' => 'required|string',
            'razorpay_subscription_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $subscription = Subscription::where('razorpay_subscription_id', $fields['razorpay_subscription_id'])
            ->where('user_id', $user->id)
            ->first();

        if (!$subscription) {
            return response()->json(['success' => false, 'message' => 'Invalid subscription.'], 400);
        }

        try {
            $api = $this->makeRazorpayApi();
            $attributes = [
                'razorpay_payment_id' => $fields['razorpay_payment_id'],
                'razorpay_subscription_id' => $fields['razorpay_subscription_id'],
                'razorpay_signature' => $fields['razorpay_signature'],
            ];

            $api->utility->verifyPaymentSignature($attributes);

            $rzpSubscription = $api->subscription->fetch($fields['razorpay_subscription_id']);

            if (in_array($rzpSubscription['status'], ['active', 'authenticated'])) {
                $this->activateSubscription(
                    $subscription,
                    $fields['razorpay_payment_id'],
                    $fields['razorpay_signature'],
                    true,
                    $rzpSubscription['status']
                );
            } else {
                $subscription->update([
                    'billing_status' => $rzpSubscription['status'],
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'AutoPay verified successfully.',
                'subscription_summary' => $user->fresh()->subscription_summary,
            ]);
        } catch (SignatureVerificationError $e) {
            return response()->json(['success' => false, 'message' => 'Invalid authorization signature.'], 400);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Failed to verify AutoPay. ' . $e->getMessage()], 500);
        }
    }

    public function cancelAutoPay(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $subscription = Subscription::where('user_id', $user->id)
            ->where('autopay_enabled', true)
            ->whereNotNull('razorpay_subscription_id')
            ->orderBy('id', 'desc')
            ->first();

        if (!$subscription) {
            return response()->json(['success' => false, 'message' => 'No active AutoPay found.'], 400);
        }

        try {
            $api = $this->makeRazorpayApi();
            $api->subscription->fetch($subscription->razorpay_subscription_id)->cancel();

            $subscription->update([
                'autopay_enabled' => false,
                'billing_status' => 'cancelled',
            ]);

            return response()->json([
                'success' => true,
                'message' => 'AutoPay has been cancelled. Your current access remains active until expiry.',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to cancel AutoPay. ' . $e->getMessage(),
            ], 500);
        }
    }

    public function cancel(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $subscription = Subscription::where('user_id', $user->id)
            ->whereIn('status', ['active', 'trial'])
            ->orderBy('id', 'desc')
            ->first();

        if (!$subscription) {
            return response()->json(['success' => false, 'message' => 'No active subscription found.'], 404);
        }

        $subscription->update([
            'status' => 'cancelled',
            'subscription_status' => 'cancelled',
            'autopay_enabled' => false,
            'billing_status' => 'cancelled',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Subscription cancelled.',
            'subscription_summary' => $user->fresh()->subscription_summary,
        ]);
    }

    protected function makeRazorpayApi(): Api
    {
        return new Api(env('RAZORPAY_KEY_ID'), env('RAZORPAY_KEY_SECRET'));
    }

    private function activateSubscription(
        Subscription $subscription,
        string $paymentId,
        string $signature,
        bool $isAutopay = false,
        ?string $billingStatus = null
    ): void {
        // Supersede any existing active/trial subscriptions for this user
        Subscription::where('user_id', $subscription->user_id)
            ->where('id', '!=', $subscription->id)
            ->whereIn('status', ['trial', 'active'])
            ->update([
                'status' => 'expired',
                'subscription_status' => 'expired',
            ]);

        $now = now();
        $endsAt = $now->copy()->addMonth();

        $updates = [
            'razorpay_payment_id' => $paymentId,
            'razorpay_signature' => $signature,
            'billing_cycle' => 'monthly',
            'status' => 'active',
            'subscription_status' => 'active',
            'payment_status' => 'paid',
        ];

        if ($isAutopay) {
            $updates['autopay_enabled'] = true;
            $updates['payment_mode'] = 'autopay';
            if ($billingStatus) {
                $updates['billing_status'] = $billingStatus;
            }
        }

        if ($subscription->status === 'pending' || !$subscription->start_date) {
            $updates['start_date'] = $now;
            $updates['expiry_date'] = $endsAt;
            $updates['subscription_start_at'] = $now;
            $updates['subscription_ends_at'] = $endsAt;
        }

        $subscription->update($updates);
    }
}
