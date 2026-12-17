<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have a
    | conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'razorpay' => [
        'key' => env('RAZORPAY_KEY_ID'),
        'secret' => env('RAZORPAY_KEY_SECRET'),
        'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET'),
        'plans' => [
            'basic' => env('RAZORPAY_PLAN_BASIC_MONTHLY'),
            'growth' => env('RAZORPAY_PLAN_GROWTH_MONTHLY'),
            'pro' => env('RAZORPAY_PLAN_PRO_MONTHLY'),
        ],
    ],

    'cloudflare' => [
        'account_id' => env('CLOUDFLARE_ACCOUNT_ID'),
        'api_token' => env('CLOUDFLARE_API_TOKEN'),
        'image_model' => env(
            'CLOUDFLARE_IMAGE_MODEL',
            '@cf/black-forest-labs/flux-1-schnell'
        ),
    ],

    'gmail' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'refresh_token' => env('GOOGLE_REFRESH_TOKEN'),
        'redirect_uri' => env('GOOGLE_REDIRECT_URI', 'http://localhost:8000/api/auth/google/callback'),
        'sender_email' => env('GOOGLE_SENDER_EMAIL', 'mail.toastkart@gmail.com'),
    ],
    'reefapi' => [
        'api_key' => env('REEFAPI_API_KEY'),
    ],
    'apify' => [
        'token' => env('APIFY_API_TOKEN'),
        'actor' => env('APIFY_MEESHO_ACTOR', 'easyapi~meesho-product-search-scraper'),
        'timeout' => (int) env('APIFY_TIMEOUT', 12),
    ],
    'meesho' => [
        'fulfillment_mode' => env('MEESHO_FULFILLMENT_MODE', 'manual_assisted'), // manual_assisted, sandbox, partner_api
        'auto_fulfill_policy' => env('MEESHO_AUTO_FULFILL_POLICY', 'paid_only'), // paid_only, allow_cod, disabled
        'partner_api_url' => env('MEESHO_PARTNER_API_URL', null),
        'partner_client_id' => env('MEESHO_PARTNER_CLIENT_ID', null),
        'partner_client_secret' => env('MEESHO_PARTNER_CLIENT_SECRET', null),
        'webhook_secret' => env('MEESHO_WEBHOOK_SECRET', null),
        'timeout' => (int) env('MEESHO_API_TIMEOUT', 15),
    ],
    'shiprocket' => [
        'base_url' => env('SHIPROCKET_BASE_URL', 'https://apiv2.shiprocket.in/v1/external'),
        'email' => env('SHIPROCKET_EMAIL'),
        'password' => env('SHIPROCKET_PASSWORD'),
        'api_token' => env('SHIPROCKET_API_TOKEN'),
        'pickup_location' => env('SHIPROCKET_PICKUP_LOCATION', 'Primary'),
        'pickup_pincode' => env('SHIPROCKET_PICKUP_PINCODE', '683549'),
        'channel_id' => env('SHIPROCKET_CHANNEL_ID'),
        'webhook_token' => env('SHIPROCKET_WEBHOOK_TOKEN'),
        'sandbox_mode' => (bool) env('SHIPROCKET_SANDBOX_MODE', false),
        'timeout' => (int) env('SHIPROCKET_TIMEOUT', 15),
    ],
    'phonepe' => [
        'env' => env('PHONEPE_ENV', 'UAT'),
        'client_id' => env('PHONEPE_CLIENT_ID'),
        'client_secret' => env('PHONEPE_CLIENT_SECRET'),
        'client_version' => env('PHONEPE_CLIENT_VERSION', '1'),
        'webhook_username' => env('PHONEPE_WEBHOOK_USERNAME'),
        'webhook_password' => env('PHONEPE_WEBHOOK_PASSWORD'),
        'frontend_url' => env('PHONEPE_FRONTEND_URL', env('FRONTEND_URL', 'http://localhost:5173')),
        'timeout' => (int) env('PHONEPE_TIMEOUT', 20),
    ],
];