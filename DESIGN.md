# Rate Limiter Design

## 1. Problem

This project implements a working Rate Limiter prototype using **NestJS** and **TypeScript**.

A rate limiter controls how many requests a client can make to an API within a specific period of time.

Example:

- Limit: 3 requests
- Window: 60 seconds

If a client sends more than 3 requests within the same 60-second window, the API rejects the request with:

```http
429 Too Many Requests
```

The goal of this implementation is to provide a simple, correct, well-tested and easy-to-understand prototype.

---

## 2. Scope

The current implementation includes:

- A configurable rate limit per endpoint.
- A custom `@RateLimit()` decorator.
- A NestJS `Guard` that applies the rate limit before the controller is executed.
- A Fixed Window Counter algorithm.
- In-memory storage.
- Client identification by `x-api-key` header.
- IP fallback when no API key is provided.
- HTTP `429 Too Many Requests` response when the limit is exceeded.
- Rate limit response headers.
- Unit tests for the core algorithm.
- End-to-end tests for the HTTP flow.

This implementation intentionally avoids external infrastructure such as Redis, databases, queues or Docker in order to keep the prototype simple and focused.

---

## 3. Chosen Algorithm

The implementation uses a **Fixed Window Counter** algorithm.

For each client, the system stores:

```ts
{
  count: number;
  windowStartedAt: number;
}
```

Where:

- `count` is the number of requests made by the client in the current window.
- `windowStartedAt` is the timestamp when the current window started.

When a request arrives:

1. The system identifies the client.
2. It checks if a counter already exists for that client.
3. If no counter exists, a new window is created.
4. If the existing window expired, the counter is reset.
5. If the client already reached the configured limit, the request is rejected.
6. Otherwise, the counter is incremented and the request is allowed.

---

## 4. Why Fixed Window Counter?

Fixed Window Counter was chosen because it is simple, deterministic, easy to test and easy to explain.

### Advantages

- Simple implementation.
- Low memory usage.
- Easy to understand.
- Easy to test.
- Good fit for a working prototype.
- No external dependencies required.

### Disadvantages

- It may allow bursts around window boundaries.
- It is less accurate than Sliding Window algorithms.

Example of burst behavior:

A client could make 3 requests at the end of one window and 3 more requests immediately at the beginning of the next window. Technically, all requests would be valid, even though they happened very close together.

For a more precise production-grade solution, a Sliding Window Counter or Token Bucket algorithm could be used.

---

## 5. Architecture Overview

The solution is divided into small components with clear responsibilities.

```txt
HTTP Request
    ↓
RateLimiterGuard
    ↓
CheckRateLimitService
    ↓
RateLimitStore
    ↓
Controller
```

The main goal of this design is to keep the core algorithm separated from NestJS and HTTP-specific details.

---

## 6. Main Components

### 6.1 RateLimitEntry

File:

```txt
src/rate-limiter/domain/rate-limit-entry.ts
```

Responsibility:

Represents the state stored for each client.

```ts
export interface RateLimitEntry {
  count: number;
  windowStartedAt: number;
}
```

---

### 6.2 RateLimitResult

File:

```txt
src/rate-limiter/domain/rate-limit-result.ts
```

Responsibility:

Represents the result of a rate limit check.

```ts
export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}
```

Fields:

- `allowed`: whether the request is allowed.
- `limit`: configured maximum number of requests.
- `remaining`: remaining requests in the current window.
- `retryAfterSeconds`: seconds until the client should retry.

---

### 6.3 RateLimitStore

File:

```txt
src/rate-limiter/ports/rate-limit-store.ts
```

Responsibility:

Defines the storage contract used by the rate limiter.

```ts
export interface RateLimitStore {
  get(key: string): Promise<RateLimitEntry | null>;
  set(key: string, entry: RateLimitEntry): Promise<void>;
  delete(key: string): Promise<void>;
}
```

The application service depends on this abstraction instead of depending directly on a specific storage implementation.

This makes the design easier to extend. For example, the in-memory store could be replaced by Redis in the future without changing the core algorithm.

---

### 6.4 InMemoryRateLimitStore

File:

```txt
src/rate-limiter/infrastructure/in-memory-rate-limit.store.ts
```

Responsibility:

Stores rate limit counters in memory using a TypeScript `Map`.

Advantages:

- No external dependency.
- Easy to run locally.
- Easy to test.
- Good enough for a single-instance prototype.

Limitations:

- Data is lost when the application restarts.
- Counters are not shared between multiple application instances.
- Not suitable for a distributed production environment.

---

### 6.5 CheckRateLimitService

File:

```txt
src/rate-limiter/application/check-rate-limit.service.ts
```

Responsibility:

Contains the core rate limiting algorithm.

This service does not know anything about:

- HTTP.
- Express.
- Controllers.
- Headers.
- NestJS request objects.

It only receives input data:

```ts
{
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}
```

And returns a `RateLimitResult`.

This separation makes the algorithm easy to test in isolation.

The optional `now` parameter is useful for tests because it allows the test suite to simulate time without waiting in real time.

---

### 6.6 RateLimit Decorator

File:

```txt
src/rate-limiter/decorators/rate-limit.decorator.ts
```

Responsibility:

Allows each endpoint to define its own rate limit.

Example:

```ts
@RateLimit({
  limit: 3,
  windowMs: 60_000,
})
```

This decorator stores metadata that is later read by the `RateLimiterGuard`.

---

### 6.7 RateLimiterGuard

File:

```txt
src/rate-limiter/guards/rate-limiter.guard.ts
```

Responsibility:

Integrates the rate limiter with the NestJS HTTP request lifecycle.

The guard:

1. Reads the rate limit configuration from the route metadata.
2. Identifies the client.
3. Calls `CheckRateLimitService`.
4. Adds rate limit headers to the response.
5. Allows the request if the client is under the limit.
6. Throws HTTP `429 Too Many Requests` if the client exceeded the limit.

If an endpoint does not use the `@RateLimit()` decorator, the guard allows the request without applying rate limiting.

---

## 7. Client Identification

The current implementation identifies clients using the `x-api-key` header.

Example:

```http
x-api-key: user-123
```

The internal key becomes:

```txt
api-key:user-123
```

If the request does not include an `x-api-key` header, the implementation falls back to the request IP:

```txt
ip:127.0.0.1
```

This keeps the prototype easy to test with tools like `curl`, Postman or automated e2e tests.

---

## 8. HTTP Behavior

When the request is allowed, the controller is executed normally.

Example response headers:

```http
X-RateLimit-Limit: 3
X-RateLimit-Remaining: 2
```

When the request exceeds the limit, the API responds with:

```http
429 Too Many Requests
```

Example response body:

```json
{
  "statusCode": 429,
  "error": "Too Many Requests",
  "message": "Rate limit exceeded",
  "retryAfterSeconds": 42
}
```

The response also includes:

```http
Retry-After: 42
```

This tells the client how many seconds it should wait before retrying.

---

## 9. Error Handling

The implementation validates invalid input in the application service.

Invalid cases include:

- Empty rate limit key.
- Non-positive limit.
- Non-integer limit.
- Non-positive window duration.
- Non-integer window duration.

When a client exceeds the configured limit, the guard throws an HTTP exception with status code `429`.

This keeps expected business errors separated from unexpected system errors.

---

## 10. Testing Strategy

The project includes both unit tests and end-to-end tests.

### 10.1 Unit Tests

Unit tests focus on the core algorithm implemented in `CheckRateLimitService`.

They cover:

- The first request is allowed.
- Requests below the limit are allowed.
- Requests above the limit are rejected.
- The counter resets after the window expires.
- Different client keys have independent counters.
- Invalid configuration throws errors.

These tests do not start an HTTP server. They directly test the algorithm, making them fast and deterministic.

### 10.2 End-to-End Tests

End-to-end tests verify the complete HTTP flow:

```txt
HTTP Request
    ↓
RateLimiterGuard
    ↓
CheckRateLimitService
    ↓
InMemoryRateLimitStore
    ↓
DemoController
    ↓
HTTP Response
```

They cover:

- Requests below the configured limit return `200`.
- Requests above the configured limit return `429`.
- Rate limit headers are included.
- Different API keys have independent counters.
- Endpoints without `@RateLimit()` are not limited.

---

## 11. Trade-offs

### 11.1 Simplicity vs Distributed Correctness

The in-memory store keeps the project simple and self-contained.

However, it only works correctly for a single application instance.

In a distributed deployment with multiple instances, each instance would have its own memory and its own counters.

For production, the store should be replaced by a shared storage solution such as Redis.

---

### 11.2 Fixed Window vs More Accurate Algorithms

Fixed Window Counter is simple and efficient, but less accurate near time window boundaries.

Alternative algorithms:

- Sliding Window Log.
- Sliding Window Counter.
- Token Bucket.
- Leaky Bucket.

These algorithms can provide smoother or more accurate rate limiting, but they also introduce additional complexity.

For this challenge, Fixed Window Counter provides a good balance between correctness, simplicity and maintainability.

---

### 11.3 Framework Integration vs Core Logic

The rate limiting algorithm is implemented in an application service instead of directly inside the NestJS guard.

This makes the code easier to test and maintain.

The guard is only responsible for HTTP/NestJS integration.

The service is responsible for the rate limiting decision.

The store is responsible for persistence.

---

## 12. Limitations

Current limitations:

- In-memory storage only.
- Counters are lost after application restart.
- Counters are not shared across multiple instances.
- Fixed Window can allow bursts near window boundaries.
- No background cleanup process for inactive clients.
- No Redis implementation.
- No per-user authentication integration.

These limitations are acceptable for this prototype and are documented as future improvements.

---

## 13. Possible Future Improvements

Possible improvements include:

- Add Redis-backed storage.
- Use atomic Redis operations or Lua scripts.
- Add Sliding Window Counter algorithm.
- Add Token Bucket algorithm.
- Add configurable default limits.
- Add route groups or user-plan-based limits.
- Add metrics for allowed and rejected requests.
- Add structured logging.
- Add cleanup for expired in-memory entries.
- Add support for multiple rate limit policies per endpoint.

---

## 14. How to Run

Install dependencies:

```bash
npm install
```

Run the application:

```bash
npm run start:dev
```

Run unit tests:

```bash
npm run test
```

Run end-to-end tests:

```bash
npm run test:e2e
```

Build the project:

```bash
npm run build
```

---

## 15. Demo

The demo endpoint is:

```http
GET /demo
```

It allows 3 requests per 60 seconds per client.

Example:

```bash
curl -i -H "x-api-key: user-1" http://localhost:3000/demo
```

After the limit is exceeded, the API returns:

```http
429 Too Many Requests
```

There is also an unlimited endpoint:

```http
GET /demo/unlimited
```

This endpoint does not use the `@RateLimit()` decorator, so the guard allows it without applying any limit.

---

## 16. AI Usage

AI was used as an assistant to reason about:

- Project structure.
- Test cases.
- Documentation.
- TypeScript and NestJS implementation details.
