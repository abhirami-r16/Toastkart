<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'payment_method')) {
                $table->string('payment_method', 50)->nullable()->after('payment_status');
            }
            if (!Schema::hasColumn('orders', 'payment_gateway')) {
                $table->string('payment_gateway', 50)->nullable()->after('payment_method');
            }
            if (!Schema::hasColumn('orders', 'merchant_order_id')) {
                $table->string('merchant_order_id', 100)->nullable()->index()->after('payment_gateway');
            }
            if (!Schema::hasColumn('orders', 'phonepe_order_id')) {
                $table->string('phonepe_order_id', 100)->nullable()->after('merchant_order_id');
            }
            if (!Schema::hasColumn('orders', 'phonepe_transaction_id')) {
                $table->string('phonepe_transaction_id', 120)->nullable()->index()->after('phonepe_order_id');
            }
            if (!Schema::hasColumn('orders', 'payment_amount')) {
                $table->decimal('payment_amount', 10, 2)->nullable()->after('phonepe_transaction_id');
            }
            if (!Schema::hasColumn('orders', 'paid_at')) {
                $table->timestamp('paid_at')->nullable()->after('payment_amount');
            }
            if (!Schema::hasColumn('orders', 'stock_deducted_at')) {
                $table->timestamp('stock_deducted_at')->nullable()->after('paid_at');
            }
            if (!Schema::hasColumn('orders', 'payment_meta')) {
                $table->json('payment_meta')->nullable()->after('stock_deducted_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $cols = [
                'payment_method',
                'payment_gateway',
                'merchant_order_id',
                'phonepe_order_id',
                'phonepe_transaction_id',
                'payment_amount',
                'paid_at',
                'stock_deducted_at',
                'payment_meta',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('orders', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};

