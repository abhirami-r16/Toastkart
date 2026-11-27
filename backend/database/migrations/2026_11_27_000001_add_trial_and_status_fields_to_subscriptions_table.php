<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('subscriptions', function (Blueprint $table) {
            if (!Schema::hasColumn('subscriptions', 'store_id')) {
                $table->unsignedBigInteger('store_id')->nullable()->after('user_id');
            }
            if (!Schema::hasColumn('subscriptions', 'plan_id')) {
                $table->string('plan_id')->nullable()->after('plan');
            }
            if (!Schema::hasColumn('subscriptions', 'subscription_status')) {
                $table->string('subscription_status')->nullable()->after('status');
            }
            if (!Schema::hasColumn('subscriptions', 'payment_status')) {
                $table->string('payment_status')->default('pending')->after('billing_status');
            }
            if (!Schema::hasColumn('subscriptions', 'trial_start_at')) {
                $table->timestamp('trial_start_at')->nullable()->after('start_date');
            }
            if (!Schema::hasColumn('subscriptions', 'trial_ends_at')) {
                $table->timestamp('trial_ends_at')->nullable()->after('trial_start_at');
            }
            if (!Schema::hasColumn('subscriptions', 'subscription_start_at')) {
                $table->timestamp('subscription_start_at')->nullable()->after('trial_ends_at');
            }
            if (!Schema::hasColumn('subscriptions', 'subscription_ends_at')) {
                $table->timestamp('subscription_ends_at')->nullable()->after('subscription_start_at');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('subscriptions', function (Blueprint $table) {
            $columns = [
                'store_id',
                'plan_id',
                'subscription_status',
                'payment_status',
                'trial_start_at',
                'trial_ends_at',
                'subscription_start_at',
                'subscription_ends_at',
            ];
            foreach ($columns as $column) {
                if (Schema::hasColumn('subscriptions', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};

