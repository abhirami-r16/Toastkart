<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveSubscriptionOrBypass
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'message' => 'Unauthenticated',
            ], 401);
        }

        if ($user->hasActiveSubscriptionOrBypass()) {
            return $next($request);
        }

        $summary = $user->subscription_summary;
        $isExpired = (bool) ($summary['is_expired'] ?? false);

        return response()->json([
            'message' => $isExpired
                ? 'Your 3-day free trial or subscription has ended. Choose a subscription plan to continue accessing your Toastkart store dashboard.'
                : 'Active subscription required to access this resource.',
            'subscription_required' => true,
            'subscription_status' => $summary['status'] ?? 'expired',
            'is_expired' => $isExpired,
        ], 403);
    }
}
