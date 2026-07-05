# IOL System Design Challenge - Rate Limiter

This project contains a working **Rate Limiter** prototype implemented with **NestJS** and **TypeScript**.

The goal is to limit how many requests a client can make to an API during a specific period of time.

Example:

```txt
3 requests per 60 seconds per client
```

If the client exceeds the limit, the API returns:

```http
429 Too Many Requests
```

---

## Features

- Fixed Window Counter algorithm.
- Custom `@RateLimit()` decorator.
- NestJS Guard integration.
- In-memory storage.
- Client identification by `x-api-key` header.
- IP fallback when no API key is provided.
- HTTP `429 Too Many Requests` response.
- Rate limit headers.
- Unit tests.
- End-to-end tests.

---

## Project Structure

```txt
src/
├── demo/
│   └── demo.controller.ts
└── rate-limiter/
    ├── application/
    │   └── check-rate-limit.service.ts
    ├── decorators/
    │   └── rate-limit.decorator.ts
    ├── domain/
    │   ├── rate-limit-entry.ts
    │   └── rate-limit-result.ts
    ├── guards/
    │   └── rate-limiter.guard.ts
    ├── infrastructure/
    │   └── in-memory-rate-limit.store.ts
    ├── ports/
    │   └── rate-limit-store.ts
    └── rate-limiter.module.ts
```

---

## How it works

The request goes through the rate limiter before reaching the controller.

```txt
HTTP Request
    ↓
RateLimiterGuard
    ↓
CheckRateLimitService
    ↓
InMemoryRateLimitStore
    ↓
Controller
```

The `RateLimiterGuard` reads the limit configured with `@RateLimit()`.

Example:

```ts
@RateLimit({
  limit: 3,
  windowMs: 60_000,
})
```

The `CheckRateLimitService` applies the Fixed Window Counter algorithm.

The `InMemoryRateLimitStore` stores the request counters using a TypeScript `Map`.

---

## Installation

```bash
npm install
```

---

## Run the app

```bash
npm run start:dev
```

The API runs on:

```txt
http://localhost:3000
```

---

## Demo

Limited endpoint:

```http
GET /demo
```

This endpoint allows 3 requests per 60 seconds per client.

Example:

```bash
curl -i -H "x-api-key: user-1" http://localhost:3000/demo
```

On Windows PowerShell:

```powershell
curl.exe -i -H "x-api-key: user-1" http://localhost:3000/demo
```

Unlimited endpoint:

```http
GET /demo/unlimited
```

Example:

```bash
curl -i http://localhost:3000/demo/unlimited
```

---

## Tests

Run unit tests:

```bash
npm run test
```

Run end-to-end tests:

```bash
npm run test:e2e
```

Run build:

```bash
npm run build
```

---

## Design Notes

This project uses in-memory storage to keep the prototype simple and self-contained.

This means:

- Counters are lost when the app restarts.
- Counters are not shared between multiple app instances.
- It is not intended for distributed production usage.

For production, the store could be replaced by Redis.

More details are available in `DESIGN.md`.

---

## AI Usage

AI was used to help with project structure, architecture decisions, tests and documentation.
