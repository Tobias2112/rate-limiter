import { beforeEach, describe, expect, it } from '@jest/globals';
import { CheckRateLimitService } from './check-rate-limit.service';
import { InMemoryRateLimitStore } from '../infrastructure/in-memory-rate-limit.store';

describe('CheckRateLimitService', () => {
  let store: InMemoryRateLimitStore;
  let service: CheckRateLimitService;

  beforeEach(() => {
    store = new InMemoryRateLimitStore();
    service = new CheckRateLimitService(store);
  });

  it('allows the first request for a client', async () => {
    const result = await service.execute({
      key: 'api-key:user-1',
      limit: 3,
      windowMs: 60_000,
      now: 1000,
    });

    expect(result.allowed).toBe(true);
    expect(result.limit).toBe(3);
    expect(result.remaining).toBe(2);
    expect(result.retryAfterSeconds).toBe(60);
  });

  it('allows requests while the client is below the limit', async () => {
    await service.execute({
      key: 'api-key:user-1',
      limit: 3,
      windowMs: 60_000,
      now: 1000,
    });

    const result = await service.execute({
      key: 'api-key:user-1',
      limit: 3,
      windowMs: 60_000,
      now: 2000,
    });

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(1);
  });

  it('rejects requests when the client reaches the limit', async () => {
    await service.execute({
      key: 'api-key:user-1',
      limit: 2,
      windowMs: 60_000,
      now: 1000,
    });

    await service.execute({
      key: 'api-key:user-1',
      limit: 2,
      windowMs: 60_000,
      now: 2000,
    });

    const result = await service.execute({
      key: 'api-key:user-1',
      limit: 2,
      windowMs: 60_000,
      now: 3000,
    });

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterSeconds).toBe(58);
  });

  it('resets the counter after the window expires', async () => {
    await service.execute({
      key: 'api-key:user-1',
      limit: 1,
      windowMs: 60_000,
      now: 1000,
    });

    const rejectedResult = await service.execute({
      key: 'api-key:user-1',
      limit: 1,
      windowMs: 60_000,
      now: 2000,
    });

    expect(rejectedResult.allowed).toBe(false);

    const allowedResult = await service.execute({
      key: 'api-key:user-1',
      limit: 1,
      windowMs: 60_000,
      now: 61_000,
    });

    expect(allowedResult.allowed).toBe(true);
    expect(allowedResult.remaining).toBe(0);
  });

  it('keeps counters separated by client key', async () => {
    await service.execute({
      key: 'api-key:user-1',
      limit: 1,
      windowMs: 60_000,
      now: 1000,
    });

    const userOneResult = await service.execute({
      key: 'api-key:user-1',
      limit: 1,
      windowMs: 60_000,
      now: 2000,
    });

    const userTwoResult = await service.execute({
      key: 'api-key:user-2',
      limit: 1,
      windowMs: 60_000,
      now: 2000,
    });

    expect(userOneResult.allowed).toBe(false);
    expect(userTwoResult.allowed).toBe(true);
  });

  it('throws an error when the key is empty', async () => {
    await expect(
      service.execute({
        key: '',
        limit: 3,
        windowMs: 60_000,
        now: 1000,
      }),
    ).rejects.toThrow('Rate limit key cannot be empty');
  });

  it('throws an error when limit is not positive', async () => {
    await expect(
      service.execute({
        key: 'api-key:user-1',
        limit: 0,
        windowMs: 60_000,
        now: 1000,
      }),
    ).rejects.toThrow('Rate limit must be a positive integer');
  });

  it('throws an error when windowMs is not positive', async () => {
    await expect(
      service.execute({
        key: 'api-key:user-1',
        limit: 3,
        windowMs: 0,
        now: 1000,
      }),
    ).rejects.toThrow('Rate limit window must be a positive integer');
  });
});