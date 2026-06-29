# Image Processor

Async image resize pipeline with job tracking. Upload an image via the web UI, process it in the background with Sharp, and download the result when ready.

## Architecture

```mermaid
flowchart LR
  FE["Frontend (Next.js :3000)"] -->|"POST /jobs, GET /jobs"| API["API (Express :8080)"]
  API --> PG[(PostgreSQL :5432)]
  API --> RQ[Redis / BullMQ :6379]
  RQ --> WR[Worker / Sharp]
  WR -->|"PATCH /internal/jobs"| API
  WR --> ST[Local file storage]
```

| Component | Role |
|-----------|------|
| **frontend/** | Upload UI, job list, status polling, download links |
| **api/** | REST API, Postgres job records, BullMQ enqueue, local storage |
| **worker/** | Pulls queue jobs, resizes images with Sharp, updates job status |
| **infra/** | Docker Compose for Redis and PostgreSQL |

## Tech stack

- **Frontend:** Next.js 16, React 19, Tailwind CSS v4
- **API:** Express 5, TypeScript, Multer, Sharp, pg, BullMQ
- **Worker:** BullMQ, Sharp, TypeScript
- **Data:** PostgreSQL 16, Redis 7

## Prerequisites

- Node.js 20+ and npm
- Docker Desktop (for Redis and PostgreSQL)

## Quick start

### 1. Clone and install dependencies

```bash
git clone <your-repo-url>
cd image-processor

cd frontend && npm install
cd ../api && npm install
cd ../worker && npm install
```

### 2. Start infrastructure

```bash
cd infra
docker compose up -d
```

On first startup, Postgres creates the `taskapp` database and runs [`infra/init.sql`](infra/init.sql) to create the `jobs` table.

If you had an older Postgres volume without the schema:

```bash
docker compose down -v
docker compose up -d
```

Verify containers are running:

```bash
docker compose ps
```

### 3. Configure environment

```bash
# From repo root
cp .env.example .env
cp frontend/.env.local.example frontend/.env.local
```

The defaults in `.env.example` work for local development. See [Environment variables](#environment-variables) below.

> **Note:** `npm run dev` in `api/` and `worker/` does not auto-load the root `.env`. Defaults in code match `.env.example`. Export variables in your shell or use a process manager if you change them.

### 4. Run services

Use separate terminals, in this order:

```bash
# Terminal 1 — API (port 8080)
cd api && npm run dev

# Terminal 2 — Worker
cd worker && npm run dev

# Terminal 3 — Frontend (port 3000)
cd frontend && npm run dev
```

Open [http://localhost:3000](http://localhost:3000), upload an image, and watch the job progress.

### 5. Verify health

```bash
curl http://localhost:8080/health
```

Expected: `{"status":"ok","postgres":"ok","redis":"ok"}`

## Environment variables

| Variable | Service | Default | Description |
|----------|---------|---------|-------------|
| `POSTGRES_USER` | Docker | `postgres` | Postgres superuser |
| `POSTGRES_PASSWORD` | Docker | `postgres` | Postgres password |
| `POSTGRES_DB` | Docker | `taskapp` | Database name |
| `PORT` | API | `8080` | API listen port |
| `REDIS_HOST` | API, Worker | `127.0.0.1` | Redis host |
| `REDIS_PORT` | API, Worker | `6379` | Redis port |
| `PGHOST` | API | `localhost` | Postgres host |
| `PGPORT` | API | `5432` | Postgres port |
| `PGUSER` | API | `postgres` | Postgres user |
| `PGPASSWORD` | API | `postgres` | Postgres password |
| `PGDATABASE` | API | `taskapp` | Postgres database |
| `STORAGE_DRIVER` | API, Worker | `local` | Storage backend (`local` only for now) |
| `LOCAL_STORAGE_ROOT` | API, Worker | `api/` | Root directory for uploads/outputs |
| `QUEUE_NAME` | API, Worker | `image-jobs` | BullMQ queue name |
| `INTERNAL_API_SECRET` | API, Worker | `dev-internal-secret` | Shared secret for worker → API internal calls |
| `MAX_UPLOAD_BYTES` | API | `10485760` (10 MB) | Max upload size |
| `API_BASE` | Worker | `http://localhost:8080` | API URL for worker |
| `NEXT_PUBLIC_API_BASE` | Frontend | — | API URL (required in `frontend/.env.local`) |

## Database setup

Schema is defined in [`infra/init.sql`](infra/init.sql) and applied automatically when Postgres starts with an empty volume.

To apply manually:

```bash
docker exec -i infra-postgres-1 psql -U postgres -d taskapp < infra/init.sql
```

## API reference

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | — | Postgres + Redis health check |
| `POST` | `/jobs` | — | Upload image (`multipart/form-data`, field `file`; optional `width`, `height`) |
| `GET` | `/jobs` | — | List all jobs (disabled in production) |
| `GET` | `/jobs/:id` | — | Get job status |
| `GET` | `/jobs/:id/download` | — | Download processed PNG |
| `PATCH` | `/internal/jobs/:id` | `X-Internal-Secret` | Worker-only status update |

## Running tests

Requires Redis and PostgreSQL running (via Docker Compose).

```bash
cd api
npm test -- --forceExit
```

## Project structure

```
image-processor/
├── frontend/          Next.js UI
├── api/               Express API + tests
├── worker/            BullMQ background processor
├── infra/             docker-compose.yml, init.sql
├── .env.example       Environment template
└── README.md
```

## Design decisions

- **BullMQ + Redis** — decouples upload from processing; supports retries without blocking the API.
- **Worker calls API (not DB directly)** — single source of truth for job state and serialization; worker stays stateless aside from storage reads.
- **Local storage for dev** — uploaded files under `api/uploads/`, outputs under `api/outputs/` (gitignored).
- **Retry policy** — 2 attempts with fixed 200 ms backoff on the queue.

## Known limitations

- No user authentication — all endpoints are public in development.
- Local file storage only — not suitable for multi-instance deployments.
- `GET /jobs` (list all) is disabled in production.
- `INTERNAL_API_SECRET` defaults to `dev-internal-secret` — set a strong secret before deploying.

## Roadmap

- Replace local storage with S3 (or similar object storage)
- Add authentication and user accounts
- Containerize the full application (API, worker, frontend)
- CI/CD pipeline improvements

## License

[ISC](LICENSE)
