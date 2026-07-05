import { Module } from '@nestjs/common';
import { CheckRateLimitService } from './application/check-rate-limit.service';
import { RateLimiterGuard } from './guards/rate-limiter.guard';
import { InMemoryRateLimitStore } from './infrastructure/in-memory-rate-limit.store';
import { RATE_LIMIT_STORE } from './ports/rate-limit-store';

@Module({
  providers: [
    CheckRateLimitService,
    RateLimiterGuard,
    InMemoryRateLimitStore,
    {
      provide: RATE_LIMIT_STORE,
      useExisting: InMemoryRateLimitStore,
    },
  ],
  exports: [RateLimiterGuard, CheckRateLimitService],
})
export class RateLimiterModule {}