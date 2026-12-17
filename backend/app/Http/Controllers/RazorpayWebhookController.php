<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use App\Models\Subscription;
use Carbon\Carbon;
use Razorpay\Api\Api;

class RazorpayWebhookController extends Controller
{
    public function handleWebhook(Request $request)
    {
        $payload = $request->getContent();
        $signature = $request->header('x-razorpay-signature');
        $secret = config('services.razorpay.webhook_secret');

        if (!$signature || !$secret) {
            Log::warning('Razorpay Webhook: Missing signature or secret.');
            return response()->json(['error' => 'Invalid configuration'], 400);
        }

        try {
            $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));
            $api->utility->verifyWebhookSignature($payload, $signature, $secret);
        } catch (\Exception $e) {
            Log::error('Razorpay Webhook Signature Verification Failed: ' . $e->getMessage());
            return response()->json(['error' => 'Invalid signature'], 400);
        }

        $data = json_decode($payload, true);
        $eventId = $request->header('x-razorpay-event-id') ?: ($data['id'] ?? null);
        $eventType = $data['event'] ?? null;

        if (!$eventId || !$eventType) {
            return response()->json(['error' => 'Invalid payload'], 400);
        }

        // Insert the event once; leave it unprocessed until handling succeeds.
        DB::table('payment_webhook_events')->insertOrIgnore([
            'provider' => 'razorpay',
            'event_id' => $eventId,
            'event_type' => $eventType,
            'payload' => $payload,
            'processed_at' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        try {
            DB::transaction(function () use ($eventId, $eventType, $data) {
                $event = DB::table('payment_webhook_events')
                    ->where('event_id', $eventId)
                    ->lockForUpdate()
                    ->first();

                if (!$event) {
                    throw new \RuntimeException('Webhook event record could not be loaded.');
                }

                if ($event->processed_at !== null) {
                    Log::info("Razorpay Webhook: Event $eventId already processed.");
                    return;
                }

                switch ($eventType) {
                    case 'payment.captured':
                        $this->handlePaymentCaptured($data);
                        break;
                    case 'payment.failed':
                        $this->handlePaymentFailed($data);
                        break;
                    case 'subscription.charged':
                        $this->handleSubscriptionCharged($data);
                        break;
                    case 'subscription.authenticated':
                    case 'subscription.activated':
                        $this->handleSubscriptionAuthenticated($data);
                        break;
                    case 'subscription.pending':
                        $this->handleSubscriptionPending($data);
                        break;
                    case 'subscription.halted':
                    case 'subscription.cancelled':
                        $this->handleSubscriptionFailed($data);
                        break;
                    default:
                        Log::info("Razorpay Webhook: Unhandled event type $eventType");
                        break;
                }

                DB::table('payment_webhook_events')
                    ->where('event_id', $eventId)
                    ->update([
                        'processed_at' => now(),
                        'updated_at' => now(),
                    ]);
            });
        } catch (\Exception $e) {
            Log::error("Razorpay Webhook Processing Error for event $eventId: " . $e->getMessage());
            return response()->json(['error' => 'Internal server error'], 500);
        }

        return response()->json(['status' => 'ok']);
    }

    private function handleSubscriptionAuthenticated($data)
    {
        $subscriptionObj = $data['payload']['subscription']['entity'] ?? null;
        $subscriptionId = $subscriptionObj['id'] ?? null;

        if (!$subscriptionId) {
            throw new \RuntimeException('Authenticated event is missing subscription ID.');
        }

        $localSubscription = Subscription::where(
            'razorpay_subscription_id',
            $subscriptionId
        )->first();

        if (!$localSubscription) {
            Log::warning("AutoPay local subscription not found: $subscriptionId");
            return;
        }

        $this->handleSubscriptionActive($data);

        // Do not re-apply the first-month addon on later activation events.
        if (
            $localSubscription->status === 'active'
            && $localSubscription->payment_status === 'paid'
        ) {
            return;
        }

        $planKey = strtolower($localSubscription->plan_id ?: $localSubscription->plan);
        $planConfig = Subscription::MONTHLY_PLANS[$planKey] ?? null;
        $expectedAmount = (int) ($planConfig['amount_paise'] ?? 0);

        if (!$expectedAmount) {
            throw new \RuntimeException('Invalid local AutoPay plan amount.');
        }

        $api = new Api(
            config('services.razorpay.key'),
            config('services.razorpay.secret')
        );

        // The authenticated webhook may not contain a payment entity.
        // Fetch the subscription invoices and find its fully paid upfront addon.
        $invoiceCollection = $api->invoice->all([
            'subscription_id' => $subscriptionId,
            'count' => 100,
        ]);

        foreach (($invoiceCollection['items'] ?? []) as $invoiceItem) {
            $invoiceId = $invoiceItem['id'] ?? null;

            if (!$invoiceId) {
                continue;
            }

            $invoice = $api->invoice->fetch($invoiceId);

            $addonAmount = 0;

            foreach (($invoice['line_items'] ?? []) as $lineItem) {
                if (
                    strtolower((string) ($lineItem['type'] ?? '')) === 'addon'
                    && strtoupper((string) ($lineItem['currency'] ?? '')) === 'INR'
                ) {
                    $addonAmount += (int) ($lineItem['amount'] ?? 0)
                        * max(1, (int) ($lineItem['quantity'] ?? 1));
                }
            }

            if (
                ($invoice['status'] ?? null) !== 'paid'
                || $addonAmount !== $expectedAmount
            ) {
                continue;
            }

            $this->reconcileSubscriptionInvoice(
                $subscriptionObj,
                $invoice,
                'addon',
                true
            );

            return;
        }

        // Mandate authorized, but no fully paid first-month addon found.
        // The user must not receive paid dashboard access yet.
        Log::info(
            "AutoPay mandate authorized; waiting for verified first-month addon payment: $subscriptionId"
        );
    }

    private function handleSubscriptionCharged($data)
    {
        $subscriptionObj = $data['payload']['subscription']['entity'] ?? null;
        $paymentObj = $data['payload']['payment']['entity'] ?? null;
        $invoiceId = $paymentObj['invoice_id'] ?? null;

        if (!$subscriptionObj || !$invoiceId) {
            throw new \RuntimeException('Subscription charged event is missing invoice details.');
        }

        $api = new Api(
            config('services.razorpay.key'),
            config('services.razorpay.secret')
        );

        $invoice = $api->invoice->fetch($invoiceId);

        $this->reconcileSubscriptionInvoice(
            $subscriptionObj,
            $invoice,
            'plan',
            false
        );
    }

    private function reconcileSubscriptionInvoice(
        array $subscriptionObj,
        $invoice,
        string $requiredLineType,
        bool $isInitialPayment
    ): void {
        $subscriptionId = $subscriptionObj['id'] ?? null;
        $invoiceId = $invoice['id'] ?? null;
        $paymentId = $invoice['payment_id'] ?? null;

        if (!$subscriptionId || !$invoiceId || !$paymentId) {
            throw new \RuntimeException('Razorpay invoice is missing subscription or payment details.');
        }

        $subscription = Subscription::where(
            'razorpay_subscription_id',
            $subscriptionId
        )->lockForUpdate()->first();

        if (!$subscription) {
            Log::warning("Local subscription not found: $subscriptionId");
            return;
        }

        if (
            $subscription->payment_status === 'paid'
            && $subscription->razorpay_payment_id === $paymentId
        ) {
            return;
        }

        $planKey = strtolower($subscription->plan_id ?: $subscription->plan);
        $planConfig = Subscription::MONTHLY_PLANS[$planKey] ?? null;
        $expectedAmount = (int) ($planConfig['amount_paise'] ?? 0);

        if (
            !$expectedAmount
            || (int) $subscription->amount !== $expectedAmount
            || ($subscriptionObj['plan_id'] ?? null) !== $subscription->razorpay_plan_id
        ) {
            throw new \RuntimeException('Razorpay subscription plan or amount does not match ToastKart.');
        }

        $lineAmount = 0;

        foreach (($invoice['line_items'] ?? []) as $lineItem) {
            if (
                strtolower((string) ($lineItem['type'] ?? '')) === $requiredLineType
                && strtoupper((string) ($lineItem['currency'] ?? '')) === 'INR'
            ) {
                $lineAmount += (int) ($lineItem['amount'] ?? 0)
                    * max(1, (int) ($lineItem['quantity'] ?? 1));
            }
        }

        $invoiceValid =
            ($invoice['subscription_id'] ?? null) === $subscriptionId
            && ($invoice['payment_id'] ?? null) === $paymentId
            && ($invoice['status'] ?? null) === 'paid'
            && strtoupper((string) ($invoice['currency'] ?? '')) === 'INR'
            && (int) ($invoice['amount'] ?? 0) === $expectedAmount
            && (int) ($invoice['amount_paid'] ?? 0) === $expectedAmount
            && (int) ($invoice['amount_due'] ?? -1) === 0
            && $lineAmount === $expectedAmount;

        if (!$invoiceValid) {
            throw new \RuntimeException(
                "Razorpay {$requiredLineType} invoice does not confirm the full plan amount."
            );
        }

        $api = new Api(
            config('services.razorpay.key'),
            config('services.razorpay.secret')
        );

        $payment = $api->payment->fetch($paymentId);

        $captured = in_array(
            strtolower((string) ($payment['captured'] ?? '')),
            ['1', 'true'],
            true
        );

        if (
            ($payment['status'] ?? null) !== 'captured'
            || !$captured
            || ($payment['invoice_id'] ?? null) !== $invoiceId
            || (int) ($payment['amount'] ?? 0) !== $expectedAmount
            || strtoupper((string) ($payment['currency'] ?? '')) !== 'INR'
            || (int) ($payment['amount_refunded'] ?? 0) !== 0
        ) {
            throw new \RuntimeException('Razorpay invoice payment is not captured successfully.');
        }

        // Replace previous trial/paid access only after the full invoice is verified.
        Subscription::where('user_id', $subscription->user_id)
            ->where('id', '!=', $subscription->id)
            ->whereIn('status', ['trial', 'active'])
            ->update([
                'status' => 'expired',
                'subscription_status' => 'expired',
            ]);

        if ($isInitialPayment) {
            $periodStart = now();
            $periodEnd = $periodStart->copy()->addMonth();
            $nextBillingTimestamp = $subscriptionObj['start_at']
                ?? $subscriptionObj['charge_at']
                ?? null;
        } else {
            $periodStart = !empty($subscriptionObj['current_start'])
                ? Carbon::createFromTimestamp((int) $subscriptionObj['current_start'])
                : now();

            $periodEnd = !empty($subscriptionObj['current_end'])
                ? Carbon::createFromTimestamp((int) $subscriptionObj['current_end'])
                : $periodStart->copy()->addMonth();

            $nextBillingTimestamp = $subscriptionObj['charge_at'] ?? null;
        }

        $updates = [
            'razorpay_payment_id' => $paymentId,
            'status' => 'active',
            'subscription_status' => 'active',
            'billing_status' => 'active',
            'payment_status' => 'paid',
            'autopay_enabled' => true,
            'payment_mode' => 'autopay',
            'expiry_date' => $periodEnd,
            'subscription_ends_at' => $periodEnd,
        ];

        if ($isInitialPayment || !$subscription->start_date) {
            $updates['start_date'] = $periodStart;
            $updates['subscription_start_at'] = $periodStart;
        }

        if ($nextBillingTimestamp) {
            $updates['next_billing_date'] = Carbon::createFromTimestamp(
                (int) $nextBillingTimestamp
            );
        }

        if (!empty($subscriptionObj['customer_id'])) {
            $updates['razorpay_customer_id'] = $subscriptionObj['customer_id'];
        }

        $subscription->update($updates);

        Log::info(
            "Razorpay verified {$requiredLineType} invoice reconciled for $subscriptionId."
        );
    }

    private function handlePaymentCaptured($data)
    {
        $paymentObj = $data['payload']['payment']['entity'] ?? null;
        if (!$paymentObj) return;

        $orderId = $paymentObj['order_id'] ?? null;
        $paymentId = $paymentObj['id'] ?? null;
        if (!$orderId || !$paymentId) return;

        $subscription = Subscription::where('razorpay_order_id', $orderId)->first();
        if (!$subscription || $subscription->payment_mode !== 'manual') return;
        if ($subscription->status !== 'pending') return;

        $planKey = strtolower($subscription->plan_id ?: $subscription->plan);
        $planConfig = Subscription::MONTHLY_PLANS[$planKey] ?? null;
        $expectedAmount = (int) ($planConfig['amount_paise'] ?? 0);

        if (!$expectedAmount || (int) $subscription->amount !== $expectedAmount) {
            throw new \RuntimeException('Manual payment amount does not match plan.');
        }

        $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));
        $order = $api->order->fetch($orderId);
        $payment = $api->payment->fetch($paymentId);

        $captured = in_array(strtolower((string) ($payment['captured'] ?? '')), ['1', 'true'], true);

        $orderValid =
            ($order['id'] ?? null) === $orderId
            && ($order['status'] ?? null) === 'paid'
            && (int) ($order['amount'] ?? 0) === $expectedAmount
            && (int) ($order['amount_paid'] ?? 0) === $expectedAmount
            && (int) ($order['amount_due'] ?? -1) === 0
            && strtoupper((string) ($order['currency'] ?? '')) === 'INR';

        $paymentValid =
            ($payment['id'] ?? null) === $paymentId
            && ($payment['order_id'] ?? null) === $orderId
            && ($payment['status'] ?? null) === 'captured'
            && $captured
            && (int) ($payment['amount'] ?? 0) === $expectedAmount
            && strtoupper((string) ($payment['currency'] ?? '')) === 'INR'
            && (int) ($payment['amount_refunded'] ?? 0) === 0;

        if (!$orderValid || !$paymentValid) {
            throw new \RuntimeException('Razorpay payment failed server-side verification.');
        }

        Subscription::where('user_id', $subscription->user_id)
            ->where('id', '!=', $subscription->id)
            ->whereIn('status', ['trial', 'active'])
            ->update(['status' => 'expired', 'subscription_status' => 'expired']);

        $now = now();
        $endsAt = $now->copy()->addMonth();

        $subscription->update([
            'razorpay_payment_id' => $paymentId,
            'status' => 'active',
            'subscription_status' => 'active',
            'payment_status' => 'paid',
            'start_date' => $now,
            'expiry_date' => $endsAt,
            'subscription_start_at' => $now,
            'subscription_ends_at' => $endsAt,
        ]);

        Log::info("Razorpay manual payment verified for subscription {$subscription->id}.");
    }

    private function handlePaymentFailed($data)
    {
        $paymentObj = $data['payload']['payment']['entity'] ?? null;
        if (!$paymentObj) return;

        $orderId = $paymentObj['order_id'] ?? null;
        if (!$orderId) return;

        $subscription = Subscription::where('razorpay_order_id', $orderId)->first();
        if ($subscription && $subscription->status === 'pending') {
            $subscription->update([
                'status' => 'failed',
                'subscription_status' => 'failed',
                'payment_status' => 'failed',
            ]);
        }
    }

    private function handleSubscriptionActive($data)
    {
        $subscriptionObj = $data['payload']['subscription']['entity'] ?? null;
        if (!$subscriptionObj) return;

        $razorpaySubscriptionId = $subscriptionObj['id'];
        $subscription = Subscription::where('razorpay_subscription_id', $razorpaySubscriptionId)->first();

        if ($subscription) {
            $subscription->billing_status = 'active';
            $subscription->autopay_enabled = true;
            $subscription->payment_mode = 'autopay';
            
            $subscription->save();
            Log::info("Razorpay Webhook: Subscription $razorpaySubscriptionId marked active/authenticated.");
        } else {
            Log::warning("Razorpay Webhook: Subscription $razorpaySubscriptionId not found in DB.");
        }
    }

    private function handleSubscriptionPending($data)
    {
        $subscriptionObj = $data['payload']['subscription']['entity'] ?? null;
        if (!$subscriptionObj) return;

        $razorpaySubscriptionId = $subscriptionObj['id'];
        $subscription = Subscription::where('razorpay_subscription_id', $razorpaySubscriptionId)->first();

        if ($subscription) {
            $subscription->billing_status = 'pending';
            $subscription->save();
            Log::info("Razorpay Webhook: Subscription $razorpaySubscriptionId marked pending.");
        }
    }

    private function handleSubscriptionFailed($data)
    {
        $subscriptionObj = $data['payload']['subscription']['entity'] ?? null;
        if (!$subscriptionObj) return;

        $razorpaySubscriptionId = $subscriptionObj['id'];
        $subscription = Subscription::where('razorpay_subscription_id', $razorpaySubscriptionId)->first();

        if ($subscription) {
            $subscription->billing_status = 'failed';
            $subscription->autopay_enabled = false;
            // Intentionally not deleting or aggressively expiring if they still have days left
            $subscription->save();
            Log::info("Razorpay Webhook: Subscription $razorpaySubscriptionId marked failed/halted.");
        }
    }
}
