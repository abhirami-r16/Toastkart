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

        // Free trial is completely free: do not create a Razorpay order during trial.
        Subscription::expireElapsedForUser((int) $user->id);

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

            // Verify Razorpay checkout signature first.
            $api->utility->verifyPaymentSignature([
                'razorpay_order_id' => $fields['razorpay_order_id'],
                'razorpay_payment_id' => $fields['razorpay_payment_id'],
                'razorpay_signature' => $fields['razorpay_signature'],
            ]);

            $planKey = strtolower($subscription->plan_id ?: $subscription->plan);
            $planConfig = Subscription::MONTHLY_PLANS[$planKey] ?? null;
            $expectedAmount = (int) ($planConfig['amount_paise'] ?? 0);

            if (
                !$expectedAmount
                || (int) $subscription->amount !== $expectedAmount
            ) {
                return response()->json([
                    'success' => false,
                    'message' => 'Saved subscription amount does not match the selected plan.',
                ], 400);
            }

            // Fetch both records directly from Razorpay.
            $order = $api->order->fetch($fields['razorpay_order_id']);
            $payment = $api->payment->fetch($fields['razorpay_payment_id']);

            $captured = in_array(
                strtolower((string) ($payment['captured'] ?? '')),
                ['1', 'true'],
                true
            );

            $orderValid =
                ($order['id'] ?? null) === $fields['razorpay_order_id']
                && ($order['status'] ?? null) === 'paid'
                && (int) ($order['amount'] ?? 0) === $expectedAmount
                && (int) ($order['amount_paid'] ?? 0) === $expectedAmount
                && (int) ($order['amount_due'] ?? -1) === 0
                && strtoupper((string) ($order['currency'] ?? '')) === 'INR';

            $paymentValid =
                ($payment['order_id'] ?? null) === $fields['razorpay_order_id']
                && ($payment['status'] ?? null) === 'captured'
                && $captured
                && (int) ($payment['amount'] ?? 0) === $expectedAmount
                && strtoupper((string) ($payment['currency'] ?? '')) === 'INR'
                && (int) ($payment['amount_refunded'] ?? 0) === 0;

            if (!$orderValid || !$paymentValid) {
                return response()->json([
                    'success' => false,
                    'message' => 'Payment is not fully captured for the selected plan amount. Dashboard access remains locked.',
                ], 400);
            }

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

        // Expire elapsed trials before deciding whether checkout is allowed.
        Subscription::expireElapsedForUser((int) $user->id);

        $subscription = null;

        if ($request->has('plan')) {
            $fields = $request->validate([
                'plan' => 'required|string|in:basic,growth,pro',
                'billing_cycle' => 'nullable|string|in:monthly',
                'store_id' => 'nullable|integer',
            ]);

            $plan = $fields['plan'];
            $planConfig = Subscription::MONTHLY_PLANS[$plan];
            $razorpayPlanId = config('services.razorpay.plans.' . $plan);

            if (!$razorpayPlanId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Monthly AutoPay plan configuration is missing for this plan.',
                ], 400);
            }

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
        $razorpayPlanId = $planConfig ? config('services.razorpay.plans.' . $planKey) : null;

        if (!$razorpayPlanId) {
            return response()->json(['success' => false, 'message' => 'Monthly AutoPay plan configuration is missing for this plan.'], 400);
        }

        try {
            $api = $this->makeRazorpayApi();

            $subscriptionData = [
                'plan_id'         => $razorpayPlanId,
                'customer_notify' => 1,
                'total_count'     => 120,

                // Collect the first month's full plan price during
                // the subscription authorisation transaction.
                'addons' => [
                    [
                        'item' => [
                            'name' => $planConfig['name'] . ' - First month subscription payment',
                            'amount' => (int) $planConfig['amount_paise'],
                            'currency' => 'INR',
                        ],
                    ],
                ],
            ];

            // The first month's amount is collected now through the upfront addon.
            // Start recurring plan billing one month after this authorization.
            $nextBillingStart = now()->addMonth();

            // Preserve any existing paid entitlement that extends beyond
            // the first prepaid month.
            $currentEntitlement = Subscription::where('user_id', $user->id)
                ->where('status', 'active')
                ->orderByDesc('id')
                ->first();

            if ($currentEntitlement) {
                $entitlementEnd = $currentEntitlement->subscription_ends_at
                    ?: $currentEntitlement->expiry_date;

                if (
                    $entitlementEnd
                    && $entitlementEnd->isFuture()
                    && $entitlementEnd->greaterThan($nextBillingStart)
                ) {
                    $nextBillingStart = $entitlementEnd->copy();
                }
            }

            $subscriptionData['start_at'] = $nextBillingStart->timestamp;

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
            // Mark a newly-created local checkout row failed only when
            // Razorpay subscription creation itself did not succeed.
            if (
                $subscription
                && $subscription->status === 'pending'
                && !$subscription->razorpay_subscription_id
                && !isset($razorpaySubscription['id'])
            ) {
                $subscription->update([
                    'status' => 'failed',
                    'subscription_status' => 'failed',
                    'payment_status' => 'failed',
                    'billing_status' => 'creation_failed',
                ]);
            }

            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Failed to initialize AutoPay. Please try again or use manual payment.',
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

            // Verify the Razorpay Checkout subscription signature.
            $api->utility->verifyPaymentSignature([
                'razorpay_payment_id' => $fields['razorpay_payment_id'],
                'razorpay_subscription_id' => $fields['razorpay_subscription_id'],
                'razorpay_signature' => $fields['razorpay_signature'],
            ]);

            $rzpSubscription = $api->subscription->fetch(
                $fields['razorpay_subscription_id']
            );

            $remoteStatus = (string) ($rzpSubscription['status'] ?? '');

            if (($rzpSubscription['plan_id'] ?? null) !== $subscription->razorpay_plan_id) {
                return response()->json([
                    'success' => false,
                    'message' => 'Razorpay subscription plan does not match the ToastKart plan.',
                ], 400);
            }

            if (!in_array($remoteStatus, ['authenticated', 'active'], true)) {
                return response()->json([
                    'success' => false,
                    'payment_confirmed' => false,
                    'message' => 'Razorpay has not completed AutoPay authorization. Current status: '
                        . ($remoteStatus ?: 'unknown'),
                ], 400);
            }

            $planKey = strtolower($subscription->plan_id ?: $subscription->plan);
            $planConfig = Subscription::MONTHLY_PLANS[$planKey] ?? null;
            $expectedAmount = (int) ($planConfig['amount_paise'] ?? 0);

            if (!$expectedAmount || (int) $subscription->amount !== $expectedAmount) {
                return response()->json([
                    'success' => false,
                    'message' => 'Saved subscription amount does not match the configured plan.',
                ], 400);
            }

            // Fetch invoices belonging only to this Razorpay subscription.
            $invoiceCollection = $api->invoice->all([
                'subscription_id' => $fields['razorpay_subscription_id'],
                'count' => 100,
            ]);

            $paidAddonInvoice = null;
            $paidInvoicePayment = null;

            foreach (($invoiceCollection['items'] ?? []) as $invoiceSummary) {
                $invoiceId = $invoiceSummary['id'] ?? null;

                if (!$invoiceId) {
                    continue;
                }

                $invoice = $api->invoice->fetch($invoiceId);

                if (
                    ($invoice['subscription_id'] ?? null) !== $fields['razorpay_subscription_id']
                    || ($invoice['status'] ?? null) !== 'paid'
                    || strtoupper((string) ($invoice['currency'] ?? '')) !== 'INR'
                    || (int) ($invoice['amount'] ?? 0) !== $expectedAmount
                    || (int) ($invoice['amount_paid'] ?? 0) !== $expectedAmount
                    || (int) ($invoice['amount_due'] ?? -1) !== 0
                    || empty($invoice['payment_id'])
                ) {
                    continue;
                }

                // The first prepaid month must be the exact addon amount.
                $addonAmount = 0;

                foreach (($invoice['line_items'] ?? []) as $lineItem) {
                    if (
                        strtolower((string) ($lineItem['type'] ?? '')) === 'addon'
                        && strtoupper((string) ($lineItem['currency'] ?? '')) === 'INR'
                    ) {
                        $addonAmount += (int) ($lineItem['amount'] ?? 0);
                    }
                }

                if ($addonAmount !== $expectedAmount) {
                    continue;
                }

                // Verify the invoice's actual payment independently of the
                // nominal authorization payment returned by Checkout.
                $invoicePayment = $api->payment->fetch($invoice['payment_id']);

                $captured = in_array(
                    strtolower((string) ($invoicePayment['captured'] ?? '')),
                    ['1', 'true'],
                    true
                );

                if (
                    ($invoicePayment['status'] ?? null) !== 'captured'
                    || !$captured
                    || ($invoicePayment['invoice_id'] ?? null) !== $invoiceId
                    || (int) ($invoicePayment['amount'] ?? 0) !== $expectedAmount
                    || strtoupper((string) ($invoicePayment['currency'] ?? '')) !== 'INR'
                    || (int) ($invoicePayment['amount_refunded'] ?? 0) !== 0
                ) {
                    continue;
                }

                $paidAddonInvoice = $invoice;
                $paidInvoicePayment = $invoicePayment;
                break;
            }

            // Mandate may be authorized before the full addon invoice is paid.
            // Keep paid access locked until the invoice is verified.
            if (!$paidAddonInvoice || !$paidInvoicePayment) {
                $subscription->update([
                    'autopay_enabled' => true,
                    'payment_mode' => 'autopay',
                    'billing_status' => 'authenticated',
                    'razorpay_customer_id' => $rzpSubscription['customer_id']
                        ?? $subscription->razorpay_customer_id,
                ]);

                return response()->json([
                    'success' => true,
                    'mandate_authorized' => true,
                    'payment_confirmed' => false,
                    'message' => 'AutoPay mandate authorized. The first full monthly plan payment is not yet confirmed; dashboard access remains locked.',
                    'subscription_summary' => $user->fresh()->subscription_summary,
                ]);
            }

            $invoicePaymentId = $paidAddonInvoice['payment_id'];
            $paidAt = !empty($paidAddonInvoice['paid_at'])
                ? \Carbon\Carbon::createFromTimestamp((int) $paidAddonInvoice['paid_at'])
                : now();

            $periodEnd = $paidAt->copy()->addMonth();

            $nextBillingTimestamp = $rzpSubscription['start_at']
                ?? $rzpSubscription['charge_at']
                ?? null;

            \Illuminate\Support\Facades\DB::transaction(function () use (
                $subscription,
                $invoicePaymentId,
                $paidAt,
                $periodEnd,
                $nextBillingTimestamp,
                $rzpSubscription,
                $remoteStatus
            ) {
                $locked = Subscription::whereKey($subscription->id)
                    ->lockForUpdate()
                    ->first();

                if (!$locked) {
                    throw new \RuntimeException('Local AutoPay subscription could not be loaded.');
                }

                if (
                    $locked->payment_status === 'paid'
                    && $locked->razorpay_payment_id === $invoicePaymentId
                ) {
                    return;
                }

                // Expire the old trial/paid record only after the upfront
                // addon invoice has been fully captured and verified.
                Subscription::where('user_id', $locked->user_id)
                    ->where('id', '!=', $locked->id)
                    ->whereIn('status', ['trial', 'active'])
                    ->update([
                        'status' => 'expired',
                        'subscription_status' => 'expired',
                    ]);

                $updates = [
                    'razorpay_payment_id' => $invoicePaymentId,
                    'status' => 'active',
                    'subscription_status' => 'active',
                    'billing_status' => $remoteStatus,
                    'payment_status' => 'paid',
                    'autopay_enabled' => true,
                    'payment_mode' => 'autopay',
                    'start_date' => $paidAt,
                    'expiry_date' => $periodEnd,
                    'subscription_start_at' => $paidAt,
                    'subscription_ends_at' => $periodEnd,
                ];

                if ($nextBillingTimestamp) {
                    $updates['next_billing_date'] = \Carbon\Carbon::createFromTimestamp(
                        (int) $nextBillingTimestamp
                    );
                }

                if (!empty($rzpSubscription['customer_id'])) {
                    $updates['razorpay_customer_id'] = $rzpSubscription['customer_id'];
                }

                $locked->update($updates);
            });

            return response()->json([
                'success' => true,
                'mandate_authorized' => true,
                'payment_confirmed' => true,
                'message' => 'The first monthly plan payment is confirmed and AutoPay is enabled.',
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
        return new Api(config('services.razorpay.key'), config('services.razorpay.secret'));
    }

    private function activateSubscription(
        Subscription $subscription,
        string $paymentId,
        string $signature,
        bool $isAutopay = false,
        ?string $billingStatus = null
    ): void {
        \Illuminate\Support\Facades\DB::transaction(function () use ($subscription, $paymentId, $signature, $isAutopay, $billingStatus) {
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
        });
    }
}
