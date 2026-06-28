# snip.ly — URL Shortener

A full-stack URL shortening service built around real system design concepts — Base-62 ID generation, Redis cache-aside, distributed rate limiting, async analytics, and horizontal scaling with Docker + Nginx.

![Stack](https://img.shields.io/badge/stack-Node%20%7C%20React%20%7C%20MongoDB%20%7C%20Redis-informational)
![Docker](https://img.shields.io/badge/deploy-Docker%20Compose-blue)

---

## What it does

- Shorten any URL to a collision-free Base-62 alias (`snip.ly/aB3x`)
- Set a custom alias (`snip.ly/my-brand`) and an optional expiry date
- 301 redirect with sub-millisecond reads via Redis cache
- Click analytics — total count, timestamps, IP address per click
- JWT-based auth with per-user dashboards (view, manage, delete your links)
- Scales horizontally — rate limit counters stay accurate across instances because they live in Redis

---

## Tech stack

| Layer | Tech |
|---|---|
| Backend | Node.js, Express |
| Database | MongoDB (Mongoose) |
| Cache / Rate limiting | Redis (ioredis) |
| Frontend | React 18, Vite, Tailwind CSS |
| Reverse proxy | Nginx |
| Containers | Docker, Docker Compose |

---

## Running locally (no Docker)

You'll need Node 18+, a running MongoDB instance, and optionally Redis. The app works without Redis — rate limiting just falls back to in-memory per instance.

```bash
# backend
cd backend
cp .env.example .env   # set JWT_SECRET and BASE_URL at minimum
npm install
npm run dev            # http://localhost:5000

# frontend (new terminal)
cd frontend
npm install
npm run dev            # http://localhost:5173
```

---

## Running with Docker

```bash
cp backend/.env.example backend/.env
docker-compose up --build
```

App is available at `http://localhost`. MongoDB and Redis are included in the compose file with persistent volumes.

### Horizontal scaling

```bash
docker-compose up --scale backend=3
```

Nginx round-robins across the three backend instances. Rate limit counters are Redis-backed so they stay consistent across all of them.

---

## Project structure

```
url-shortener/
├── backend/
│   └── src/
│       ├── config/       # MongoDB + Redis connection setup
│       ├── models/       # Mongoose schemas (ShortURL, User, Analytics, Counter)
│       ├── services/     # Business logic (URL shortening, auth, Base-62 encoding)
│       ├── routes/       # Express routers (auth, url, redirect)
│       └── middleware/   # JWT auth, rate limiter, error handler
├── frontend/
│   └── src/
│       ├── pages/        # Home, Dashboard, Analytics, Login, Register
│       ├── components/   # Navbar
│       ├── context/      # Auth state (React Context + localStorage)
│       └── api/          # Axios instance with JWT interceptor
├── nginx/                # Reverse proxy config
├── docs/                 # System design writeup
└── docker-compose.yml
```

---

## API reference

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Register, returns JWT |
| POST | `/api/auth/login` | — | Login, returns JWT |
| POST | `/api/shorten` | Optional | Create short URL |
| GET | `/:shortCode` | — | 301 redirect |
| GET | `/api/analytics/:shortCode` | — | Click stats |
| GET | `/api/urls` | Required | All links for current user |
| DELETE | `/api/url/:id` | Required | Delete a link (owner only) |

---

## Environment variables

Copy `backend/.env.example` and fill in:

| Variable | Description |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET` | Secret used to sign tokens |
| `BASE_URL` | Base URL for generated short links (e.g. `http://localhost:5000`) |
| `CACHE_TTL` | Redis cache TTL in seconds (default 3600) |

---

## Key design decisions

**Base-62 sequential IDs** — A global counter in MongoDB is atomically incremented per URL creation. The resulting integer is Base-62 encoded into a short string. Because IDs are sequential and unique, codes are collision-free by design — no retry loops, no hash-and-check.

**Cache-aside on reads** — Every redirect checks Redis first. On a miss, it queries MongoDB and writes the result to Redis with a TTL. If Redis is down, reads fall through to MongoDB silently — no error surfaced to the user.

**Async analytics** — Click tracking (writing to the Analytics collection + incrementing `clickCount`) happens inside a `setImmediate()` callback, after the 301 response is already sent. Zero latency added to the redirect path.

**Lazy rate limiter store** — The rate limiter tries to connect to Redis on the first request. If Redis is unavailable, it falls back to in-memory — so a missing Redis at startup never crashes the server.

**Sparse TTL index** — The `expiresAt` field on `ShortURL` is backed by a MongoDB sparse index. Only documents that actually have an expiry date are included, so the TTL job doesn't scan the whole collection.

---

## Docs

`docs/DOCUMENTATION.md` has the full system design writeup — requirements, HLD, schema, caching strategy, sequence diagrams, and trade-off analysis.
