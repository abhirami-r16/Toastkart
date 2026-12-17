<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Store;
use App\Services\PhonePe\PhonePeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PhonePeController extends Controller
{
    public function __construct(protected PhonePeService $phonePe)
    {
    }

    /**
     * Restrict PhonePe checkout strictly to CocoAmiora (slug: amiora / Coconut Theme).
     */
    private function resolveCocoAmioraStore(?int $storeId = null, ?string $storeSlug = null): ?Store
    {
        $store = null;

        if ($storeId) {
            $store = Store::find($storeId);
        } elseif ($storeSlug) {
            $store = Store::where('slug', $storeSlug)->first();
        }

        if (!$store) {
            $store = Store::where('slug', 'amiora')->first();
        }

        if (!$store || !$this->isCocoAmioraStore($store)) {
            return null;
        }

        return $store;
    }

    private function isCocoAmioraStore(?Store $store): bool
    {
        if (!$store) {
            return false;
        }

        $slug = strtolower(trim((string) $store->slug));
        $name = strtolower(trim((string) $store->name));
        $category = strtolower(trim((string) $store->category));

        if ($slug === 'amiora' || str_contains($name, 'amiora')) {
            return true;
        }

        return in_array((int) $store->id, [86, 45], true) && str_contains($category, 'coconut');
    }

    /**
     * Initiate or retry a PhonePe Standard Checkout V2 payment for a CocoAmiora order.
     * POST /api/payments/phonepe/initiate
     */
    public function initiatePayment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'store_id' => 'nullable|integer',
            'store_slug' => 'nullable|string|max:100',
            'order_id' => 'nullable|integer',
            'customer_name' => 'required_without:order_id|string|max:255',
            'customer_email' => 'nullable|email|max:255',
            'customer_phone' => 'required_without:order_id|string|max:20',
            'shipping_address' => 'required_without:order_id|string|max:1000',
            'items' => 'required_without:order_id|array|min:1',
            'items.*.product_id' => 'required_with:items|integer',
            'items.*.quantity' => 'required_with:items|integer|min:1|max:100',
            'redirect_base_url' => 'nullable|url|max:255',
        ]);

        $store = $this->resolveCocoAmioraStore(
            isset($validated['store_id']) ? (int) $validated['store_id'] : null,
            $validated['store_slug'] ?? null
        );

        if (!$store) {
            return response()->json([
                'success' => false,
                'message' => 'PhonePe checkout is enabled exclusively for CocoAmiora.',
            ], 403);
        }

        if (!$this->phonePe->isConfigured()) {
            return response()->json([
                'success' => false,
                'message' => 'PhonePe gateway credentials are not configured on the server.',
            ], 503);
        }

        try {
            $order = DB::transaction(function () use ($validated, $store) {
                // Retry path: reuse existing eligible pending/failed/cancelled order without duplicating
                if (!empty($validated['order_id'])) {
                    $existing = Order::with('items')
                        ->where('id', (int) $validated['order_id'])
                        ->where('store_id', $store->id)
                        ->lockForUpdate()
                        ->firstOrFail();

                    if (strtoupper((string) $existing->payment_status) === 'PAID') {
                        throw new \RuntimeException('ALREADY_PAID');
                    }

                    // Recalculate server amount from current product prices if items have product_id
                    $merchantOrderId = 'AMIORA_' . $existing->id . '_' . time() . '_' . Str::upper(Str::random(4));
                    $existing->update([
                        'payment_method' => 'phonepe',
                        'payment_gateway' => 'PhonePe',
                        'payment_status' => 'PENDING',
                        'merchant_order_id' => $merchantOrderId,
                        'payment_amount' => $existing->total_amount,
                    ]);

                    return $existing->fresh(['items']);
                }

                // New order path: fetch authoritative product prices from DB
                $subtotal = 0.0;
                $orderItemsData = [];

                foreach ($validated['items'] as $item) {
                    $product = Product::where('id', (int) $item['product_id'])
                        ->where(function ($q) use ($store) {
                            $q->where('store_id', $store->id)->orWhereNull('store_id');
                        })
                        ->first();

                    if (!$product) {
                        throw new \InvalidArgumentException("Product ID {$item['product_id']} was not found for CocoAmiora.");
                    }

                    $qty = (int) $item['quantity'];
                    $unitPrice = round((float) $product->price, 2);
                    if ($unitPrice <= 0) {
                        throw new \InvalidArgumentException("Product '{$product->name}' has an invalid price.");
                    }

                    $itemSubtotal = round($unitPrice * $qty, 2);
                    $subtotal += $itemSubtotal;

                    $orderItemsData[] = [
                        'product_id' => $product->id,
                        'product_name' => $product->name,
                        'quantity' => $qty,
                        'price' => $unitPrice,
                        'subtotal' => $itemSubtotal,
                    ];
                }

                $subtotal = round($subtotal, 2);
                $tax = round($subtotal * 0.05, 2);
                $totalAmount = round($subtotal + $tax, 2);

                if ($totalAmount <= 0) {
                    throw new \InvalidArgumentException('Calculated order total must be greater than zero.');
                }

                $customerEmail = !empty($validated['customer_email'])
                    ? $validated['customer_email']
                    : ('guest_' . preg_replace('/\D+/', '', (string) $validated['customer_phone']) . '@cocoamiora.local');

                $customer = Customer::firstOrCreate(
                    [
                        'store_id' => $store->id,
                        'email' => $customerEmail,
                    ],
                    [
                        'name' => $validated['customer_name'],
                        'phone' => $validated['customer_phone'],
                        'address' => $validated['shipping_address'],
                    ]
                );

                $maxId = Order::max('id') ?? 0;
                $orderNumber = '#ORD-' . ($maxId + 1001);

                $order = Order::create([
                    'order_number' => $orderNumber,
                    'store_id' => $store->id,
                    'customer_id' => $customer->id,
                    'customer_name' => $validated['customer_name'],
                    'customer_email' => $customerEmail,
                    'customer_phone' => $validated['customer_phone'],
                    'shipping_address' => $validated['shipping_address'],
                    'subtotal' => $subtotal,
                    'tax' => $tax,
                    'total_amount' => $totalAmount,
                    'status' => 'Pending',
                    'payment_status' => 'PENDING',
                    'payment_method' => 'phonepe',
                    'payment_gateway' => 'PhonePe',
                    'payment_amount' => $totalAmount,
                ]);

                $merchantOrderId = 'AMIORA_' . $order->id . '_' . time() . '_' . Str::upper(Str::random(4));
                $order->update(['merchant_order_id' => $merchantOrderId]);

                foreach ($orderItemsData as $itemData) {
                    $itemData['order_id'] = $order->id;
                    OrderItem::create($itemData);
                }

                return $order->fresh(['items']);
            });
        } catch (\RuntimeException $e) {
            if ($e->getMessage() === 'ALREADY_PAID') {
                return response()->json([
                    'success' => false,
                    'message' => 'This order has already been paid.',
                ], 409);
            }
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        } catch (\InvalidArgumentException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        $configuredFrontend = rtrim((string) config('services.phonepe.frontend_url', 'https://cocoamiora.com'), '/');
        $requestedBase = rtrim((string) ($validated['redirect_base_url'] ?? ''), '/');
        $isProd = $this->phonePe->getEnvironment() === 'PRODUCTION';

        // In PRODUCTION, never send a localhost redirectUrl to PhonePe
        if ($isProd && ($requestedBase === '' || str_contains($requestedBase, 'localhost') || str_contains($requestedBase, '127.0.0.1'))) {
            $frontendBase = $configuredFrontend;
        } else {
            $frontendBase = $requestedBase !== '' ? $requestedBase : $configuredFrontend;
        }
        $redirectUrl = "{$frontendBase}/store/amiora/payment?phonepe_order={$order->merchant_order_id}&order_id={$order->id}";
        $amountPaise = (int) round(((float) $order->total_amount) * 100);

        try {
            $pgResponse = $this->phonePe->createPayment(
                $order->merchant_order_id,
                $amountPaise,
                $redirectUrl,
                [
                    'udf1' => (string) $order->order_number,
                    'udf2' => (string) $order->store_id,
                    'udf3' => (string) $order->id,
                ],
                "CocoAmiora Order {$order->order_number}"
            );

            $order->update([
                'phonepe_order_id' => $pgResponse['orderId'] ?? $order->phonepe_order_id,
                'payment_meta' => array_merge($order->payment_meta ?? [], [
                    'last_init_at' => now()->toIso8601String(),
                    'phonepe_state' => $pgResponse['state'] ?? 'PENDING',
                    'expire_at' => $pgResponse['expireAt'] ?? null,
                ]),
            ]);

            return response()->json([
                'success' => true,
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'merchant_order_id' => $order->merchant_order_id,
                'phonepe_order_id' => $pgResponse['orderId'] ?? null,
                'amount' => (float) $order->total_amount,
                'amount_paise' => $amountPaise,
                'redirect_url' => $pgResponse['redirectUrl'],
            ]);
        } catch (\Throwable $e) {
            Log::error('PhonePe initiatePayment error', [
                'order_id' => $order->id,
                'merchant_order_id' => $order->merchant_order_id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Unable to initiate PhonePe payment: ' . $e->getMessage(),
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'merchant_order_id' => $order->merchant_order_id,
            ], 502);
        }
    }

    /**
     * Independently verify payment status with PhonePe Order Status API V2.
     * GET /api/payments/phonepe/status/{merchantOrderId}
     */
    public function checkStatus(string $merchantOrderId): JsonResponse
    {
        $order = Order::with(['items.product', 'customer', 'store'])
            ->where('merchant_order_id', $merchantOrderId)
            ->first();

        if (!$order || !$this->isCocoAmioraStore($order->store)) {
            return response()->json([
                'success' => false,
                'message' => 'CocoAmiora order not found for this merchant order ID.',
            ], 404);
        }

        try {
            $statusData = $this->phonePe->getOrderStatus($merchantOrderId, true);
            $updatedOrder = $this->reconcileOrderWithPhonePeResponse($order, $statusData);
            $state = strtoupper((string) ($statusData['state'] ?? 'PENDING'));

            return response()->json($this->formatStatusResponse($updatedOrder, $state));
        } catch (\Throwable $e) {
            Log::error('PhonePe checkStatus failed', [
                'merchant_order_id' => $merchantOrderId,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'payment_status' => $order->payment_status,
                'order' => $order,
            ], 502);
        }
    }

    /**
     * Explicit verification endpoint called by the frontend after PhonePe redirect.
     * POST /api/payments/phonepe/verify
     */
    public function verifyCallback(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'merchant_order_id' => 'required|string|max:100',
        ]);

        return $this->checkStatus($validated['merchant_order_id']);
    }

    /**
     * PhonePe Server-to-Server Webhook Endpoint.
     * POST /api/webhooks/phonepe
     */
    public function handleWebhook(Request $request): JsonResponse
    {
        $authHeader = $request->header('Authorization');

        if (!$this->phonePe->verifyWebhookAuthorization($authHeader)) {
            Log::warning('PhonePe Webhook: Unauthorized signature/credentials.');
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $rawBody = $request->getContent();
        $data = json_decode($rawBody, true);

        if (!is_array($data) || !is_array($data['payload'] ?? null)) {
            return response()->json(['success' => false, 'message' => 'Invalid payload'], 400);
        }

        $eventType = (string) ($data['event'] ?? 'unknown');
        $payload = $data['payload'];
        $merchantOrderId = (string) ($payload['merchantOrderId'] ?? '');
        $state = strtoupper((string) ($payload['state'] ?? ''));
        $txId = (string) ($payload['paymentDetails'][0]['transactionId'] ?? '');

        if ($merchantOrderId === '') {
            return response()->json(['success' => false, 'message' => 'Missing merchantOrderId'], 400);
        }

        $order = Order::with(['items', 'customer', 'store'])
            ->where('merchant_order_id', $merchantOrderId)
            ->first();

        if (!$order || !$this->isCocoAmioraStore($order->store)) {
            Log::warning('PhonePe Webhook: Order not found or non-CocoAmiora store', [
                'merchant_order_id' => $merchantOrderId,
            ]);
            return response()->json(['status' => 'ok', 'message' => 'Order ignored']);
        }

        $eventId = 'phonepe_' . hash(
            'sha256',
            "{$eventType}|{$merchantOrderId}|{$state}|{$txId}|{$rawBody}"
        );

        if (DB::table('payment_webhook_events')
            ->where('provider', 'phonepe')
            ->where('event_id', $eventId)
            ->exists()) {
            return response()->json(['status' => 'ok', 'message' => 'Already processed']);
        }

        try {
            // Never trust the webhook payment state or amount by itself.
            $verifiedPayload = $this->phonePe->getOrderStatus($merchantOrderId, true);

            $returnedMerchantOrderId = (string) ($verifiedPayload['merchantOrderId'] ?? '');
            if ($returnedMerchantOrderId !== '' && !hash_equals($merchantOrderId, $returnedMerchantOrderId)) {
                throw new \RuntimeException('PhonePe returned a different merchant order ID.');
            }

            $this->reconcileOrderWithPhonePeResponse($order, $verifiedPayload);

            // Record only after successful verification and reconciliation.
            DB::table('payment_webhook_events')->insertOrIgnore([
                'provider' => 'phonepe',
                'event_id' => $eventId,
                'event_type' => $eventType,
                'payload' => json_encode([
                    'event' => $eventType,
                    'merchantOrderId' => $merchantOrderId,
                    'webhook_state' => $state,
                    'verified_state' => $verifiedPayload['state'] ?? null,
                    'verified_amount' => $verifiedPayload['amount'] ?? null,
                    'transactionId' => $verifiedPayload['paymentDetails'][0]['transactionId'] ?? null,
                ]),
                'processed_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {
            Log::error('PhonePe Webhook verification/reconciliation error', [
                'merchant_order_id' => $merchantOrderId,
                'error' => $e->getMessage(),
            ]);

            // A non-2xx response allows PhonePe to retry the webhook.
            return response()->json(['status' => 'error', 'message' => 'Processing failed'], 500);
        }

        return response()->json(['status' => 'ok']);
    }

    /**
     * Reconcile an Order inside a locked DB transaction against PhonePe's verified payload.
     */
    private function reconcileOrderWithPhonePeResponse(Order $order, array $phonePePayload): Order
    {
        return DB::transaction(function () use ($order, $phonePePayload) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::with(['items', 'customer'])
                ->where('id', $order->id)
                ->lockForUpdate()
                ->firstOrFail();

            $state = strtoupper((string) ($phonePePayload['state'] ?? 'PENDING'));
            $rawAmount = $phonePePayload['amount'] ?? null;
            $returnedAmountPaise = is_numeric($rawAmount) ? (int) $rawAmount : null;
            $expectedAmountPaise = (int) round(((float) $lockedOrder->total_amount) * 100);

            $returnedMerchantOrderId = (string) ($phonePePayload['merchantOrderId'] ?? '');
            if ($returnedMerchantOrderId !== '' &&
                !hash_equals((string) $lockedOrder->merchant_order_id, $returnedMerchantOrderId)) {
                throw new \RuntimeException('PhonePe merchant order ID does not match the local order.');
            }

            $paymentDetails = $phonePePayload['paymentDetails'] ?? [];
            $firstDetail = is_array($paymentDetails) && !empty($paymentDetails[0]) ? $paymentDetails[0] : [];
            $transactionId = $firstDetail['transactionId'] ?? ($phonePePayload['transactionId'] ?? $lockedOrder->phonepe_transaction_id);
            $phonePeOrderId = $phonePePayload['orderId'] ?? $lockedOrder->phonepe_order_id;

            // A COMPLETED payment must include the exact server-calculated amount.
            if ($state === 'COMPLETED') {
                if ($returnedAmountPaise === null ||
                    (float) $rawAmount !== (float) $returnedAmountPaise ||
                    $returnedAmountPaise !== $expectedAmountPaise) {
                    Log::critical('PhonePe amount verification failed.', [
                        'order_id' => $lockedOrder->id,
                        'expected_paise' => $expectedAmountPaise,
                        'returned_amount' => $rawAmount,
                    ]);

                    throw new \RuntimeException(
                        'PhonePe payment amount is missing or does not match the order total. Payment was not marked as paid.'
                    );
                }
            }

            if ($state === 'COMPLETED') {
                $wasAlreadyPaid = strtoupper((string) $lockedOrder->payment_status) === 'PAID';

                $lockedOrder->update([
                    'payment_status' => 'PAID',
                    'payment_method' => 'phonepe',
                    'payment_gateway' => 'PhonePe',
                    'phonepe_order_id' => $phonePeOrderId,
                    'phonepe_transaction_id' => $transactionId,
                    'payment_amount' => $lockedOrder->total_amount,
                    'paid_at' => $lockedOrder->paid_at ?? now(),
                    'payment_meta' => array_merge($lockedOrder->payment_meta ?? [], [
                        'phonepe_state' => 'COMPLETED',
                        'payment_mode' => $firstDetail['paymentMode'] ?? null,
                        'verified_at' => now()->toIso8601String(),
                    ]),
                ]);

                // Deduct inventory & trigger customer/fulfillment workflows at most once
                if (!$wasAlreadyPaid && $lockedOrder->stock_deducted_at === null) {
                    foreach ($lockedOrder->items as $item) {
                        if ($item->product_id) {
                            $product = Product::lockForUpdate()->find($item->product_id);
                            if ($product) {
                                $newStock = max(0, (int) $product->stock_quantity - (int) $item->quantity);
                                $stockStatus = $newStock <= 0 ? 'Out of Stock' : ($newStock <= 5 ? 'Low Stock' : 'In Stock');
                                $product->update([
                                    'stock_quantity' => $newStock,
                                    'status' => $stockStatus,
                                ]);
                            }
                        }
                    }

                    if ($lockedOrder->customer) {
                        $lockedOrder->customer->increment('total_orders');
                        $lockedOrder->customer->increment('total_spent', (float) $lockedOrder->total_amount);
                    }

                    $lockedOrder->update(['stock_deducted_at' => now()]);

                    try {
                        app(\App\Services\Fulfillment\MeeshoFulfillmentService::class)->processNewToastkartOrder($lockedOrder);
                    } catch (\Throwable $e) {
                        Log::warning('Fulfillment hook failed after PhonePe PAID: ' . $e->getMessage());
                    }
                }
            } elseif ($state === 'FAILED') {
                // Never overwrite an already PAID order
                if (strtoupper((string) $lockedOrder->payment_status) !== 'PAID') {
                    $lockedOrder->update([
                        'payment_status' => 'FAILED',
                        'phonepe_order_id' => $phonePeOrderId,
                        'phonepe_transaction_id' => $transactionId,
                        'payment_meta' => array_merge($lockedOrder->payment_meta ?? [], [
                            'phonepe_state' => 'FAILED',
                            'error_code' => $phonePePayload['errorCode'] ?? ($firstDetail['errorCode'] ?? null),
                            'checked_at' => now()->toIso8601String(),
                        ]),
                    ]);
                }
            } else {
                // PENDING or other intermediate state — do not mark PAID or cancel order
                if (strtoupper((string) $lockedOrder->payment_status) !== 'PAID') {
                    $lockedOrder->update([
                        'payment_status' => 'PENDING',
                        'phonepe_order_id' => $phonePeOrderId,
                        'payment_meta' => array_merge($lockedOrder->payment_meta ?? [], [
                            'phonepe_state' => $state,
                            'checked_at' => now()->toIso8601String(),
                        ]),
                    ]);
                }
            }

            return $lockedOrder->fresh(['items.product', 'customer', 'store']);
        });
    }

    private function formatStatusResponse(Order $order, string $phonePeState, ?string $message = null): array
    {
        $isPaid = strtoupper((string) $order->payment_status) === 'PAID';
        $isPhonePeCompleted = strtoupper($phonePeState) === 'COMPLETED';
        $isVerifiedPaid = $isPaid && $isPhonePeCompleted;

        return [
            'success' => $isVerifiedPaid,
            'message' => $message ?? (
                $isVerifiedPaid
                    ? 'Payment verified successfully.'
                    : ($isPaid
                        ? "The order is marked paid locally, but PhonePe's latest status is {$phonePeState}. Please check again."
                        : ($order->payment_status === 'FAILED'
                            ? 'Payment failed or was cancelled.'
                            : 'Payment is still pending.'))
            ),
            'phonepe_state' => $phonePeState,
            'payment_status' => $order->payment_status,
            'payment_method' => $order->payment_method,
            'payment_gateway' => $order->payment_gateway,
            'merchant_order_id' => $order->merchant_order_id,
            'phonepe_order_id' => $order->phonepe_order_id,
            'phonepe_transaction_id' => $order->phonepe_transaction_id,
            'order_id' => $order->id,
            'order_number' => $order->order_number,
            'amount' => (float) $order->total_amount,
            'paid_at' => $order->paid_at?->toIso8601String(),
            'order' => $order,
        ];
    }
}

