<?php

namespace App\Services\PhonePe;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Reusable PhonePe Standard Checkout API V2 client.
 * Supports UAT (Sandbox) and PRODUCTION environments using O-Bearer OAuth2 tokens.
 */
class PhonePeService
{
    private const SANDBOX_AUTH_URL = 'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token';
    private const SANDBOX_BASE_URL = 'https://api-preprod.phonepe.com/apis/pg-sandbox';
    private const PROD_AUTH_URL = 'https://api.phonepe.com/apis/identity-manager/v1/oauth/token';
    private const PROD_BASE_URL = 'https://api.phonepe.com/apis/pg';

    public function getEnvironment(): string
    {
        $env = strtoupper((string) config('services.phonepe.env', 'UAT'));
        return in_array($env, ['PROD', 'PRODUCTION', 'LIVE'], true) ? 'PRODUCTION' : 'UAT';
    }

    public function isConfigured(): bool
    {
        return !empty(config('services.phonepe.client_id'))
            && !empty(config('services.phonepe.client_secret'))
            && !empty(config('services.phonepe.client_version'));
    }

    public function getAuthUrl(): string
    {
        return $this->getEnvironment() === 'PRODUCTION' ? self::PROD_AUTH_URL : self::SANDBOX_AUTH_URL;
    }

    public function getBaseUrl(): string
    {
        return $this->getEnvironment() === 'PRODUCTION' ? self::PROD_BASE_URL : self::SANDBOX_BASE_URL;
    }

    /**
     * Fetch and cache PhonePe V2 O-Bearer access token.
     */
    public function getAccessToken(bool $forceRefresh = false): string
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('PhonePe credentials are not configured in backend environment.');
        }

        $env = $this->getEnvironment();
        $cacheKey = "phonepe_oauth_token_{$env}";

        if (!$forceRefresh && Cache::has($cacheKey)) {
            $cached = Cache::get($cacheKey);
            if (is_string($cached) && $cached !== '') {
                return $cached;
            }
        }

        $timeout = (int) config('services.phonepe.timeout', 20);

        $response = Http::timeout($timeout)
            ->asForm()
            ->post($this->getAuthUrl(), [
                'client_id' => config('services.phonepe.client_id'),
                'client_version' => (string) config('services.phonepe.client_version', '1'),
                'client_secret' => config('services.phonepe.client_secret'),
                'grant_type' => 'client_credentials',
            ]);

        if (!$response->successful()) {
            Log::error('PhonePe OAuth token request failed', [
                'status' => $response->status(),
                'body' => $response->json() ?? $response->body(),
            ]);
            throw new RuntimeException('Failed to authenticate with PhonePe OAuth2 endpoint.');
        }

        $data = $response->json();
        $token = $data['access_token'] ?? null;

        if (!$token) {
            throw new RuntimeException('PhonePe OAuth2 response did not contain an access_token.');
        }

        // Cache slightly shorter than expires_at to avoid clock skew expiration
        $expiresAt = isset($data['expires_at']) ? (int) $data['expires_at'] : (time() + 900);
        $ttlSeconds = max(60, $expiresAt - time() - 60);
        Cache::put($cacheKey, $token, now()->addSeconds($ttlSeconds));

        return $token;
    }

    /**
     * Initiate a PhonePe Standard Checkout V2 payment session.
     *
     * @param string $merchantOrderId Unique merchant order ID per payment attempt
     * @param int $amountPaise Payable amount in paise (INR * 100)
     * @param string $redirectUrl URL PhonePe redirects customer back to after checkout
     * @param array $metaInfo Optional safe metadata (udf1..udf5)
     * @param string $message Checkout description
     */
    public function createPayment(
        string $merchantOrderId,
        int $amountPaise,
        string $redirectUrl,
        array $metaInfo = [],
        string $message = 'CocoAmiora Order Payment'
    ): array {
        $payload = [
            'merchantOrderId' => $merchantOrderId,
            'amount' => $amountPaise,
            'expireAfter' => 1200,
            'paymentFlow' => [
                'type' => 'PG_CHECKOUT',
                'message' => $message,
                'merchantUrls' => [
                    'redirectUrl' => $redirectUrl,
                ],
            ],
        ];

        if (!empty($metaInfo)) {
            $payload['metaInfo'] = $metaInfo;
        }

        $response = $this->authorizedRequest('post', '/checkout/v2/pay', $payload);

        if (!$response->successful()) {
            $err = $response->json();
            Log::error('PhonePe createPayment failed', [
                'merchantOrderId' => $merchantOrderId,
                'status' => $response->status(),
                'error' => $err,
                'content_type' => $response->header('Content-Type'),
            ]);
            $msg = $err['message'] ?? $err['code'] ?? 'PhonePe payment initiation failed.';
            throw new RuntimeException($msg);
        }

        $data = $response->json();
        if (empty($data['redirectUrl'])) {
            throw new RuntimeException('PhonePe did not return a redirectUrl.');
        }

        return $data;
    }

    /**
     * Independently query PhonePe Order Status API V2.
     */
    public function getOrderStatus(string $merchantOrderId, bool $details = true): array
    {
        $query = $details ? '?details=true' : '';
        $response = $this->authorizedRequest('get', "/checkout/v2/order/{$merchantOrderId}/status{$query}");

        if (!$response->successful()) {
            $err = $response->json();
            Log::error('PhonePe getOrderStatus failed', [
                'merchantOrderId' => $merchantOrderId,
                'status' => $response->status(),
                'error' => $err,
            ]);
            $msg = $err['message'] ?? $err['code'] ?? 'Unable to verify payment status with PhonePe.';
            throw new RuntimeException($msg);
        }

        return $response->json() ?? [];
    }

    /**
     * Verify PhonePe V2 Webhook Authorization header: SHA256(username:password).
     */
    public function verifyWebhookAuthorization(?string $incomingHeader): bool
    {
        $username = (string) config('services.phonepe.webhook_username', '');
        $password = (string) config('services.phonepe.webhook_password', '');

        if ($username === '' || $password === '' || !$incomingHeader) {
            return false;
        }

        $expectedHash = hash('sha256', "{$username}:{$password}");
        $normalized = trim($incomingHeader);

        // Support either raw hex digest or prefixed "SHA256 <digest>"
        if (stripos($normalized, 'SHA256 ') === 0) {
            $normalized = trim(substr($normalized, 7));
        }

        return hash_equals(strtolower($expectedHash), strtolower($normalized));
    }

    /**
     * Execute an authorized request, retrying once with a fresh token on 401.
     */
    private function authorizedRequest(string $method, string $path, array $body = [])
    {
        $timeout = (int) config('services.phonepe.timeout', 20);
        $url = $this->getBaseUrl() . $path;
        $token = $this->getAccessToken(false);

        $request = Http::timeout($timeout)->withHeaders([
            'Content-Type' => 'application/json',
            'Authorization' => "O-Bearer {$token}",
        ]);

        $response = $method === 'post' ? $request->post($url, $body) : $request->get($url);

        if ($response->status() === 401) {
            $token = $this->getAccessToken(true);
            $response = Http::timeout($timeout)->withHeaders([
                'Content-Type' => 'application/json',
                'Authorization' => "O-Bearer {$token}",
            ])->{$method}($url, $body);
        }

        return $response;
    }
}

