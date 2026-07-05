import { Inject, Injectable } from '@nestjs/common'
import { RateLimitResult } from '../domain/rate-limit-result'
import { RATE_LIMIT_STORE } from '../ports/rate-limit-store'
import type { RateLimitStore } from '../ports/rate-limit-store';

export interface CheckRateLimitParams {
    key: string;
    limit: number;
    windowMs: number;
    now?: number;
}

@Injectable()
export class CheckRateLimitService {
    constructor(
        @Inject(RATE_LIMIT_STORE)
        private readonly store: RateLimitStore
    ){}

    async execute({
        key,
        limit,
        windowMs,
        now = Date.now()
    }: CheckRateLimitParams): Promise<RateLimitResult> {
        if (!key.trim()) {
            throw new Error('Rate limit key cannot be empty')
        }

        if (!Number.isInteger(limit) || limit <= 0){
            throw new Error('Rate limit must be a positive integer')
        }

        if (!Number.isInteger(windowMs) || windowMs <= 0){
            throw new Error('Rate limit window must be a positive integer')
        }

        const currentEntry = await this.store.get(key)

        if (!currentEntry) {
            await this.store.set(key, {
                count: 1,
                windowStartedAt: now
            })

            return {
                allowed: true,
                limit,
                remaining: limit - 1,
                retryAfterSeconds: Math.ceil(windowMs / 1000)
            }
        }

        const elapsedMs = now - currentEntry.windowStartedAt;
        const windowExpired = elapsedMs >= windowMs;

        if (windowExpired) {
            await this.store.set(key, {
                count: 1,
                windowStartedAt: now
            })

            return {
                allowed: true,
                limit,
                remaining: limit - 1,
                retryAfterSeconds: Math.ceil(windowMs / 1000)
            }
        }

        const remainingWindowMs = windowMs - elapsedMs;

        if(currentEntry.count >= limit) {
            return {
                allowed: false,
                limit,
                remaining: 0,
                retryAfterSeconds: Math.ceil(remainingWindowMs / 1000)
            }
        }

        const updatedCount = currentEntry.count + 1;

        await this.store.set(key, {
            count: updatedCount,
            windowStartedAt: currentEntry.windowStartedAt,
            });

        return {
        allowed: true,
        limit,
        remaining: limit - updatedCount,
        retryAfterSeconds: Math.ceil(remainingWindowMs / 1000),
        };
    }
}