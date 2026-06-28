# System Design — URL Shortener (snip.ly)

Full design notes covering requirements, architecture decisions, data flow, and trade-offs.

---

## 1. Problem Scope & Requirements

### Functional Requirements

- Accept a long URL and return a short alphanumeric alias
- Redirect users from a short code to the original URL (301)
- Support optional custom aliases and link expiry dates
- Track click analytics per short URL (count, IP, timestamp)
- Allow authenticated users to manage (view, delete) their own links
- Support anonymous URL creation (no account required)

### Scale Assumptions

| Metric | Estimate |
|---|---|
| Write throughput | ~100 M new URLs / day (~1,157 writes/sec) |
| Read throughput | ~10x writes → ~1,000 reads/sec |
| Short code length | ≤ 7 characters (Base-62) |
| Data retention | Indefinite unless expiry set or manually deleted |

### Non-Functional Requirements

- **Low latency on reads** — redirects should feel instant
- **High availability** — redirect path must not depend on Redis being up
- **Horizontal scalability** — can run N backend instances behind a load balancer
- **Fault tolerance** — Redis failure degrades gracefully (cache miss, in-memory rate limiting), service stays up

---

## 2. High-Level Design

```
Client
  │
  ▼
Nginx (port 80)
  ├── /api/*  ──────────► Backend (Express, port 5000)
  ├── /:shortCode ──────► Backend
  └── /*  ─────────────► Frontend (React, Nginx, port 80)
                               │
                         ┌─────┴─────┐
                         ▼           ▼
                      MongoDB      Redis
```

Nginx acts as the single entry point. API calls and short-code redirects go to the backend. Everything else (static assets) is served by the frontend Nginx container.

---

## 3. API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Register a new user, returns JWT + user object |
| POST | `/api/auth/login` | — | Login, returns JWT + user object |
| POST | `/api/shorten` | Optional | Create a short URL |
| POST | `/api/v1/data/shorten` | Optional | Spec-aligned alias (same handler) |
| GET | `/:shortCode` | — | 301 redirect to original URL |
| GET | `/api/analytics/:shortCode` | — | Returns URL record + last 100 click events |
| GET | `/api/urls` | Required | All short URLs owned by current user |
| DELETE | `/api/url/:id` | Required | Delete a URL (owner-only) |

### POST `/api/shorten` — request body

```json
{
  "originalUrl": "https://example.com/very/long/path",
  "customAlias": "my-link",   // optional
  "expiresAt": "2025-12-31T00:00:00.000Z"  // optional
}
```

### POST `/api/shorten` — response

```json
{
  "shortUrl": "http://localhost:5000/my-link",
  "shortCode": "my-link",
  "expiresAt": "2025-12-31T00:00:00.000Z"
}
```

---

## 4. Data Schema

### ShortURL

```js
{
  shortCode:    String,   // unique, indexed
  originalUrl:  String,
  userId:       ObjectId, // null for anonymous links
  expiresAt:    Date,     // null = no expiry; sparse TTL index on this field
  clickCount:   Number,   // denormalized counter for fast reads
  lastAccessed: Date,
  createdAt:    Date,
  updatedAt:    Date
}
```

### User

```js
{
  name:      String,
  email:     String,  // unique, lowercase
  password:  String,  // bcrypt hash (10 rounds)
  createdAt: Date,
  updatedAt: Date
}
```

### Analytics

```js
{
  shortCode:  String,  // indexed
  ipAddress:  String,
  userAgent:  String,
  timestamp:  Date
}
```

### Counter

```js
{
  _id: "url_seq",
  seq: Number   // atomically incremented on every URL creation
}
```

---

## 5. URL Shortening — Short Code Generation

The system uses Base-62 sequential ID encoding to generate short codes.

**Algorithm:**

1. Atomically increment a global counter in MongoDB using `findOneAndUpdate` with `$inc`
2. Encode the returned integer as a Base-62 string using charset `0-9a-zA-Z`
3. Store the code in the `ShortURL` collection

**Why this works:**

- Sequential IDs are globally unique by definition — two concurrent writes will get different IDs
- `findOneAndUpdate` with `$inc` is atomic in MongoDB under single-document ACID guarantees
- No collisions are possible for generated codes. Custom aliases still get a uniqueness check

**Capacity:**

| Code length | Unique values |
|---|---|
| 1 char | 62 |
| 4 chars | ~14.7 M |
| 7 chars | ~3.5 trillion |

At 100 M URLs/day, a 7-char Base-62 space lasts ~95 years.

**Alternative considered: MD5/SHA hash + truncation**
Rejected because truncated hashes have a non-zero collision probability and require a retry loop on conflict. Sequential IDs are simpler and collision-free.

---

## 6. Redirect Flow & Caching Strategy

The read path (redirect) is the hottest path in the system. It uses **cache-aside** (lazy population):

```
Client → GET /:shortCode
  │
  ▼
Redis.get("url:<shortCode>")
  ├── HIT  → return URL immediately (O(1), sub-ms)
  └── MISS →
        MongoDB.findOne({ shortCode })
          ├── not found → 404
          └── found →
                Redis.set("url:<shortCode>", url, EX, TTL)
                return URL
```

After the 301 response is sent, analytics recording happens asynchronously:

```js
setImmediate(async () => {
  await Analytics.create({ shortCode, ipAddress, userAgent });
  await ShortURL.updateOne({ shortCode }, { $inc: { clickCount: 1 } });
});
```

This means analytics never add latency to the redirect. The user is already navigating to the destination while the DB writes happen in the background.

**Cache invalidation:** When a URL is deleted, the corresponding Redis key is explicitly removed (`DEL url:<shortCode>`).

**Redis failure:** The Redis client is configured with `enableOfflineQueue: false` and `maxRetriesPerRequest: 0`. Any error during a cache read/write is caught and swallowed — the request falls through to MongoDB without any error surfaced to the client.

---

## 7. Rate Limiting

Two limiters are applied:

| Limiter | Endpoint | Window | Limit |
|---|---|---|---|
| `shortenLimiter` | `POST /api/shorten` | 15 min | 30 requests |
| `apiLimiter` | All `/api/*` routes | 60 sec | 120 requests |

**Store resolution:** On the first request, the limiter checks if Redis is reachable (via a `PING`). If yes, it uses `rate-limit-redis` so counters are shared across all backend instances. If not, it falls back to in-memory — each instance tracks independently.

This means the Redis-backed limiter is used in Docker (where Redis is always up) and the in-memory fallback kicks in for local development without Redis.

---

## 8. Authentication

- Registration and login return a signed JWT (`jsonwebtoken`, 7-day expiry)
- Passwords are hashed with bcrypt (10 rounds) before storage
- The JWT payload contains `{ id, email }`
- Two middleware variants: `authMiddleware` (required, 401 on failure) and `optionalAuth` (injects user if token present, no error if absent)
- URL shortening uses `optionalAuth` so it works for both anonymous users and logged-in users

---

## 9. Horizontal Scaling

```bash
docker-compose up --scale backend=3
```

Nginx upstream config:

```nginx
upstream api_servers {
    server backend:5000;
    # Docker Compose DNS resolves "backend" to all container IPs
}
```

When scaled, Docker Compose creates multiple containers all accessible under the `backend` hostname. Nginx round-robins across them.

**What stays consistent across instances:**
- Short code generation — Counter is in MongoDB, `findOneAndUpdate` is atomic
- Rate limiting — counters are in Redis, shared by all instances
- Caching — all instances read/write to the same Redis instance

---

## 10. Link Expiry

MongoDB's TTL index handles automatic expiry:

```js
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });
```

- `expireAfterSeconds: 0` means MongoDB deletes the document at the exact `expiresAt` time
- `sparse: true` means documents without an `expiresAt` value are excluded from the index entirely — no wasted index space for permanent links
- MongoDB's TTL background job runs roughly every 60 seconds, so actual deletion may lag by up to a minute

---

## 11. System Trade-offs

| Decision | Trade-off |
|---|---|
| Sequential ID + Base-62 over hash | Collision-free, but requires a centralized Counter. In a distributed write-heavy setup, the counter can become a bottleneck (mitigated by range allocation or ticket servers) |
| Cache-aside over write-through | Simpler to implement; first read after creation is always a cache miss. Write-through would populate the cache on creation |
| In-memory rate limit fallback | Provides resilience but means limits aren't enforced globally when Redis is down |
| 301 over 302 redirects | Browser-cached after first visit (faster repeat redirects), but prevents click count from being recorded on cached redirects |
| Async analytics via `setImmediate` | Redirect latency is near-zero, but a crash between response and analytics write loses that click event |
| Denormalized `clickCount` on ShortURL | Avoids `COUNT(*)` queries on the Analytics collection for the dashboard, but `clickCount` and `Analytics.length` can diverge on crash |

---

## 12. Sequence Diagrams

### Shorten URL

```
Client          Backend         MongoDB         Redis
  │                │               │               │
  │─ POST /shorten ──────────────► │               │
  │                │               │               │
  │                │─ Counter.nextId() ────────────►│               │
  │                │◄──────────────── seq: 42 ──────│               │
  │                │                               │
  │                │─ encode(42) → "g" ────────────|
  │                │                               │
  │                │─ ShortURL.create() ──────────►│               │
  │                │◄──────────────────────────────│               │
  │◄── { shortUrl } ──────────────│               │               │
```

### Redirect

```
Client          Backend         Redis           MongoDB
  │                │               │               │
  │─ GET /abc ────►│               │               │
  │                │─ GET url:abc ►│               │
  │                │◄── HIT: url ──│               │
  │◄── 301 ────────│               │               │
  │                │               │               │
  │  [async]       │               │               │
  │                │─ Analytics.create() ─────────►│
  │                │─ ShortURL.$inc(clickCount) ───►│
```
