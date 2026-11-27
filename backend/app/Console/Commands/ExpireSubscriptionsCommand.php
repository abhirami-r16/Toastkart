<?php

namespace App\Console\Commands;

use App\Models\Subscription;
use Illuminate\Console\Command;

class ExpireSubscriptionsCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'subscriptions:expire-elapsed';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Idempotently expire elapsed 3-day free trials and paid subscriptions.';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $expiredCount = Subscription::expireAllElapsed();

        $this->info("Expired {$expiredCount} elapsed trial/subscription record(s).");

        return self::SUCCESS;
    }
}

