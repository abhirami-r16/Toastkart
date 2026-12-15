<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Subscription extends Model
{
    use HasFactory;

    public const TRIAL_HOURS = 72;

    public const MONTHLY_PLANS = [
        'basic' => [
            'id' => 'basic',
            'name' => 'Basic',
            'price_inr' => 799,
            'amount_paise' => 79900,
            'billing_cycle' => 'monthly',
            'env_key' => 'RAZORPAY_PLAN_BASIC_MONTHLY',
        ],
        'growth' => [
            'id' => 'growth',
            'name' => 'Growth',
            'price_inr' => 999,
            'amount_paise' => 99900,
            'billing_cycle' => 'monthly',
            'env_key' => 'RAZORPAY_PLAN_GROWTH_MONTHLY',
        ],
        'pro' => [
            'id' => 'pro',
            'name' => 'Pro',
            'price_inr' => 1499,
            'amount_paise' => 149900,
            'billing_cycle' => 'monthly',
            'env_key' => 'RAZORPAY_PLAN_PRO_MONTHLY',
        ],
    ];

    protected $fillable = [
        'user_id',
        'store_id',
        'plan',
        'plan_id',
        'billing_cycle',
        'amount',
        'currency',
        'razorpay_order_id',
        'razorpay_payment_id',
        'razorpay_signature',
        'razorpay_customer_id',
        'razorpay_subscription_id',
        'razorpay_plan_id',
        'payment_mode',
        'autopay_enabled',
        'status',
        'subscription_status',
        'billing_status',
        'payment_status',
        'start_date',
        'expiry_date',
        'trial_start_at',
        'trial_ends_at',
        'subscription_start_at',
        'subscription_ends_at',
        'next_billing_date',
    ];

    protected $casts = [
        'autopay_enabled' => 'boolean',
        'start_date' => 'datetime',
        'expiry_date' => 'datetime',
        'trial_start_at' => 'datetime',
        'trial_ends_at' => 'datetime',
        'subscription_start_at' => 'datetime',
        'subscription_ends_at' => 'datetime',
        'next_billing_date' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function store()
    {
        return $this->belongsTo(Store::class);
    }

    /**
     * Scope to subscriptions that represent real trial, active, expired, or
     * legitimately cancelled subscriptions (excluding unpaid abandoned checkout orders).
     */
    public function scopeQualifyingHistory($query)
    {
        return $query->where(function ($q) {
            $q->whereIn('status', ['trial', 'active', 'expired'])
              ->orWhereIn('subscription_status', ['trial', 'active', 'expired'])
              ->orWhere(function ($cancelled) {
                  $cancelled->where(function ($cStatus) {
                      $cStatus->where('status', 'cancelled')
                              ->orWhere('subscription_status', 'cancelled');
                  })->where(function ($evidence) {
                      $evidence->whereNotNull('razorpay_payment_id')
                               ->orWhereIn('payment_status', ['paid', 'trial', 'captured', 'authorized'])
                               ->orWhereNotNull('trial_start_at')
                               ->orWhereNotNull('trial_ends_at')
                               ->orWhereNotNull('subscription_start_at')
                               ->orWhereNotNull('subscription_ends_at')
                               ->orWhereNotNull('start_date')
                               ->orWhereNotNull('expiry_date');
                  });
              });
        });
    }

    /**
     * Start a 3-day (72-hour) free trial for an eligible store owner.
     * Never grants a duplicate or reset trial if the user already has
     * any qualifying trial, active, expired, or cancelled subscription history.
     */
    public static function startFreeTrialForUser(User $user, ?int $storeId = null): self
    {
        $existing = self::where('user_id', $user->id)
            ->qualifyingHistory()
            ->latest('id')
            ->first();

        if ($existing) {
            return $existing;
        }

        $trialStart = now();
        $trialEnd = $trialStart->copy()->addHours(self::TRIAL_HOURS);

        return self::create([
            'user_id' => $user->id,
            'store_id' => $storeId,
            'plan' => 'basic',
            'plan_id' => 'basic',
            'billing_cycle' => 'monthly',
            'amount' => 0,
            'currency' => 'INR',
            'status' => 'trial',
            'subscription_status' => 'trial',
            'payment_status' => 'trial',
            'payment_mode' => 'trial',
            'autopay_enabled' => false,
            'start_date' => $trialStart,
            'expiry_date' => $trialEnd,
            'trial_start_at' => $trialStart,
            'trial_ends_at' => $trialEnd,
        ]);
    }

    /**
     * Idempotently expire any elapsed trials or paid subscriptions for a user.
     */
    public static function expireElapsedForUser(int $userId): int
    {
        $now = now();
        $expiredCount = 0;

        $expiredCount += self::where('user_id', $userId)
            ->where(function ($q) {
                $q->where('status', 'trial')
                  ->orWhere('subscription_status', 'trial');
            })
            ->where(function ($q) use ($now) {
                $q->where(function ($sub) use ($now) {
                    $sub->whereNotNull('trial_ends_at')
                        ->where('trial_ends_at', '<=', $now);
                })->orWhere(function ($sub) use ($now) {
                    $sub->whereNull('trial_ends_at')
                        ->whereNotNull('expiry_date')
                        ->where('expiry_date', '<=', $now);
                });
            })
            ->update([
                'status' => 'expired',
                'subscription_status' => 'expired',
            ]);

        $expiredCount += self::where('user_id', $userId)
            ->where(function ($q) {
                $q->where('status', 'active')
                  ->orWhere('subscription_status', 'active');
            })
            ->where(function ($q) use ($now) {
                $q->where(function ($sub) use ($now) {
                    $sub->whereNotNull('subscription_ends_at')
                        ->where('subscription_ends_at', '<=', $now);
                })->orWhere(function ($sub) use ($now) {
                    $sub->whereNull('subscription_ends_at')
                        ->whereNotNull('expiry_date')
                        ->where('expiry_date', '<=', $now);
                });
            })
            ->update([
                'status' => 'expired',
                'subscription_status' => 'expired',
            ]);

        return $expiredCount;
    }

    /**
     * Idempotently expire all elapsed trials and paid subscriptions platform-wide.
     */
    public static function expireAllElapsed(): int
    {
        $now = now();
        $expiredCount = 0;

        $expiredCount += self::where(function ($q) {
                $q->where('status', 'trial')
                  ->orWhere('subscription_status', 'trial');
            })
            ->where(function ($q) use ($now) {
                $q->where(function ($sub) use ($now) {
                    $sub->whereNotNull('trial_ends_at')
                        ->where('trial_ends_at', '<=', $now);
                })->orWhere(function ($sub) use ($now) {
                    $sub->whereNull('trial_ends_at')
                        ->whereNotNull('expiry_date')
                        ->where('expiry_date', '<=', $now);
                });
            })
            ->update([
                'status' => 'expired',
                'subscription_status' => 'expired',
            ]);

        $expiredCount += self::where(function ($q) {
                $q->where('status', 'active')
                  ->orWhere('subscription_status', 'active');
            })
            ->where(function ($q) use ($now) {
                $q->where(function ($sub) use ($now) {
                    $sub->whereNotNull('subscription_ends_at')
                        ->where('subscription_ends_at', '<=', $now);
                })->orWhere(function ($sub) use ($now) {
                    $sub->whereNull('subscription_ends_at')
                        ->whereNotNull('expiry_date')
                        ->where('expiry_date', '<=', $now);
                });
            })
            ->update([
                'status' => 'expired',
                'subscription_status' => 'expired',
            ]);

        return $expiredCount;
    }
}
