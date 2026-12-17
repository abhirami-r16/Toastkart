<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasFactory, Notifiable, HasApiTokens;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'phone',
        'google_id',
        'auth_provider',
        'subscription_bypass',
        'subscription_bypass_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'subscription_bypass' => 'boolean',
            'subscription_bypass_at' => 'datetime',
        ];
    }

    protected $appends = [
        'subscription_bypass',
        'has_active_subscription',
        'subscription_summary',
    ];

    public function hasSubscriptionBypass(): bool
    {
        if (!empty($this->attributes['subscription_bypass'])) {
            return true;
        }

        $bypassEmail = strtolower(trim(config('auth.special_bypass_owner_email', env('SPECIAL_BYPASS_OWNER_EMAIL', 'emvithaofficial@gmail.com'))));
        return !empty($this->email) && strtolower(trim($this->email)) === $bypassEmail;
    }

    public function isAdminUser(): bool
    {
        return $this->role === 'admin'
            || $this->email === 'admin@gmail.com'
            || $this->email === 'admin@toastkart.local';
    }

    public function hasActiveSubscriptionOrBypass(): bool
    {
        if ($this->isAdminUser() || $this->hasSubscriptionBypass()) {
            return true;
        }

        Subscription::expireElapsedForUser($this->id);

        return $this->activeSubscription()->exists();
    }

    public function getSubscriptionBypassAttribute(): bool
    {
        return $this->hasSubscriptionBypass();
    }

    public function getHasActiveSubscriptionAttribute(): bool
    {
        return $this->hasActiveSubscriptionOrBypass();
    }

    public function getSubscriptionSummaryAttribute(): array
    {
        if ($this->isAdminUser() || $this->hasSubscriptionBypass()) {
            return [
                'status' => 'active',
                'is_trial' => false,
                'is_expired' => false,
                'is_paid_active' => true,
                'has_access' => true,
                'plan' => 'pro',
                'monthly_price' => 1499,
                'billing_cycle' => 'monthly',
                'trial_start_at' => null,
                'trial_ends_at' => null,
                'trial_remaining_seconds' => 0,
                'subscription_start_at' => null,
                'subscription_ends_at' => null,
                'autopay_enabled' => false,
            ];
        }

        Subscription::expireElapsedForUser($this->id);

        $activeSub = $this->activeSubscription()->first();

        // An authorized AutoPay mandate can belong to a separate pending
        // subscription while the user's existing trial/paid access continues.
        $autopaySub = $this->subscriptions()
            ->where('autopay_enabled', true)
            ->whereNotNull('razorpay_subscription_id')
            ->where(function ($q) {
                $q->whereNull('billing_status')
                    ->orWhereNotIn('billing_status', ['cancelled', 'failed']);
            })
            ->whereIn('status', ['pending', 'active'])
            ->latest('id')
            ->first();

        if ($activeSub) {
            $status = $activeSub->subscription_status ?: $activeSub->status;
            $isTrial = $status === 'trial';
            $trialEnd = $activeSub->trial_ends_at ?? $activeSub->expiry_date;
            $subEnd = $activeSub->subscription_ends_at ?? $activeSub->expiry_date;
            $planKey = strtolower($activeSub->plan_id ?: $activeSub->plan ?: 'basic');
            $planInfo = Subscription::MONTHLY_PLANS[$planKey] ?? Subscription::MONTHLY_PLANS['basic'];

            return [
                'id' => $activeSub->id,
                'status' => $status,
                'is_trial' => $isTrial,
                'is_expired' => false,
                'is_paid_active' => !$isTrial,
                'has_access' => true,
                'plan' => $planKey,
                'plan_name' => $planInfo['name'],
                'monthly_price' => $planInfo['price_inr'],
                'billing_cycle' => $activeSub->billing_cycle ?: 'monthly',
                'trial_start_at' => $isTrial ? ($activeSub->trial_start_at ?? $activeSub->start_date)?->toIso8601String() : null,
                'trial_ends_at' => $isTrial ? $trialEnd?->toIso8601String() : null,
                'trial_remaining_seconds' => $isTrial && $trialEnd ? max(0, now()->diffInSeconds($trialEnd, false)) : 0,
                'subscription_start_at' => !$isTrial ? ($activeSub->subscription_start_at ?? $activeSub->start_date)?->toIso8601String() : null,
                'subscription_ends_at' => !$isTrial ? $subEnd?->toIso8601String() : null,
                'autopay_enabled' => (bool) ($activeSub->autopay_enabled || $autopaySub),
            ];
        }

        $latest = $this->subscriptions()
            ->qualifyingHistory()
            ->latest('id')
            ->first();

        $latestStatus = $latest ? ($latest->subscription_status ?: $latest->status) : 'none';
        $isExpired = $latestStatus === 'expired' || $latestStatus === 'cancelled';

        return [
            'id' => $latest?->id,
            'status' => $latestStatus,
            'is_trial' => false,
            'is_expired' => $isExpired,
            'is_paid_active' => false,
            'has_access' => false,
            'plan' => $latest?->plan_id ?: $latest?->plan,
            'plan_name' => $latest ? (Subscription::MONTHLY_PLANS[strtolower($latest->plan_id ?: $latest->plan ?: 'basic')]['name'] ?? 'Basic') : null,
            'monthly_price' => $latest ? (Subscription::MONTHLY_PLANS[strtolower($latest->plan_id ?: $latest->plan ?: 'basic')]['price_inr'] ?? 799) : null,
            'billing_cycle' => $latest?->billing_cycle ?: 'monthly',
            'trial_start_at' => ($latest?->trial_start_at ?? $latest?->start_date)?->toIso8601String(),
            'trial_ends_at' => ($latest?->trial_ends_at ?? $latest?->expiry_date)?->toIso8601String(),
            'trial_remaining_seconds' => 0,
            'subscription_start_at' => $latest?->subscription_start_at?->toIso8601String(),
            'subscription_ends_at' => ($latest?->subscription_ends_at ?? $latest?->expiry_date)?->toIso8601String(),
            'autopay_enabled' => (bool) $autopaySub,
        ];
    }

    public function stores()
    {
        return $this->hasMany(Store::class);
    }

    public function subscriptions()
    {
        return $this->hasMany(Subscription::class);
    }

    public function activeSubscription()
    {
        $now = now();

        return $this->hasOne(Subscription::class)
            ->where(function ($q) use ($now) {
                $q->where(function ($paid) use ($now) {
                    $paid->where('status', 'active')
                        ->where(function ($exp) use ($now) {
                            $exp->whereNull('subscription_ends_at')
                                ->whereNull('expiry_date')
                                ->orWhere('subscription_ends_at', '>', $now)
                                ->orWhere('expiry_date', '>', $now);
                        });
                })->orWhere(function ($trial) use ($now) {
                    $trial->where('status', 'trial')
                        ->where(function ($exp) use ($now) {
                            $exp->where('trial_ends_at', '>', $now)
                                ->orWhere(function ($fallback) use ($now) {
                                    $fallback->whereNull('trial_ends_at')
                                        ->where('expiry_date', '>', $now);
                                });
                        });
                });
            })
            ->orderByRaw("CASE WHEN status = 'active' THEN 0 ELSE 1 END")
            ->latest('id');
    }
}
