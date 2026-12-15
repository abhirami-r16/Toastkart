<?php

namespace App\Console\Commands;

use App\Models\Subscription;
use Illuminate\Console\Command;

class ExpireElapsedSubscriptions extends Command
{
    protected $signature = 'subscriptions:expire-elapsed';

    protected $description = 'Mark elapsed 72-hour free trials and expired paid subscriptions as expired';

    public function handle(): int
    {
        $expiredCount = Subscription::expireAllElapsed();
        $this->info("Expired {$expiredCount} elapsed subscription(s).");

        return self::SUCCESS;
    }
}

