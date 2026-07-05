import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { InMemoryRateLimitStore } from '../src/rate-limiter/infrastructure/in-memory-rate-limit.store';
import { beforeEach, describe, expect, it, afterEach } from '@jest/globals';

describe('RateLimiter e2e', () => {
  let app: INestApplication;
  let store: InMemoryRateLimitStore;

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    store = app.get(InMemoryRateLimitStore);
    store.clear();
  });

  afterEach(async () => {
    await app.close();
  });

  it('allows requests below the configured limit', async () => {
    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'e2e-user-1')
      .expect(200)
      .expect('X-RateLimit-Limit', '3')
      .expect('X-RateLimit-Remaining', '2');

    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'e2e-user-1')
      .expect(200)
      .expect('X-RateLimit-Remaining', '1');
  });

  it('returns 429 when the configured limit is exceeded', async () => {
    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'e2e-user-2')
      .expect(200);

    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'e2e-user-2')
      .expect(200);

    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'e2e-user-2')
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'e2e-user-2')
      .expect(429);

    expect(response.body.statusCode).toBe(429);
    expect(response.body.error).toBe('Too Many Requests');
    expect(response.body.message).toBe('Rate limit exceeded');
    expect(response.headers['retry-after']).toBeDefined();
  });

  it('does not share counters between different api keys', async () => {
    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'client-a')
      .expect(200);

    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'client-a')
      .expect(200);

    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'client-a')
      .expect(200);

    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'client-a')
      .expect(429);

    await request(app.getHttpServer())
      .get('/demo')
      .set('x-api-key', 'client-b')
      .expect(200)
      .expect('X-RateLimit-Remaining', '2');
  });

  it('does not apply rate limit to endpoints without RateLimit decorator', async () => {
    for (let i = 0; i < 10; i++) {
      await request(app.getHttpServer())
        .get('/demo/unlimited')
        .set('x-api-key', 'unlimited-user')
        .expect(200);
    }
  });
});