# Qulls-Be — Portfolio & Command Center API

![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?style=flat-square&logo=fastify&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)

Production-grade RESTful API powering the **Qulls Portfolio & Personal Command Center** (`https://api.qulls.my.id`). Built with **Fastify 5**, **TypeScript**, **Prisma ORM**, **PostgreSQL 16**, **Redis 7**, and **Zod** end-to-end schema validation, backed by an automated **CI/CD pipeline** with ephemeral database testing, **GHCR** container publishing, zero-prompt SSH auto-deployment, and real-time **Discord** notifications.

---

## Key Highlights

- **High-Throughput Fastify 5 Core** — Modular plugin architecture with `fastify-type-provider-zod` for runtime request/response validation and automatic OpenAPI / Swagger UI generation (`@fastify/swagger` & `@fastify/swagger-ui`).
- **Security-First Design** — HTTP security headers (`@fastify/helmet`), strict CORS origin allowlisting (`@fastify/cors`), JWT authentication (`@fastify/jwt`), scrypt admin password hashing, and AES-encrypted integration credentials (`INTEGRATIONS_ENCRYPTION_KEY`).
- **Full-Featured Domain Modules** — 20 cohesive modules covering Portfolio CMS (`profile`, `portfolio`, `projects`, `experiences`, `education`, `skills`, `certifications`, `social`), Operations (`tasks`, `schedules`, `finance`, `contact`, `uploads`), GitHub & IMAP Integrations (`repository`, `integrations`), and Observability (`visitor-logs`, `error-logs`, `system`, `root`).
- **Production Container Stack** — Orchestrated via Docker Compose (`qulls-api`, `qulls-postgres`, `qulls-redis` with AOF persistence) with container-level healthchecks and internal bridge networking.
- **Automated DevOps & CI/CD** — Ephemeral PostgreSQL integration tests in GitHub Actions, multi-stage Docker builds pushed to GHCR, automated VPS deployment over SSH, and Discord status alerts.

---

## Architecture Overview

```mermaid
flowchart LR
    Client["Client / Next.js FE<br/>(qulls.my.id)"] -->|HTTPS| Nginx["Nginx Reverse Proxy<br/>(TLS Termination)"]
    Nginx -->|127.0.0.1:4000| API["qulls-api<br/>(Fastify 5 + Node 22)"]
    API -->|Prisma ORM| PG[("qulls-postgres<br/>PostgreSQL 16")]
    API -->|ioredis| Redis[("qulls-redis<br/>Redis 7 AOF")]
    API -->|HTTPS / IMAP| Ext["External Services<br/>(GitHub API / Mail)"]
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime & Language** | Node.js 22, TypeScript 5.9 (`ES Modules`) |
| **Web Framework** | Fastify 5, `fastify-plugin`, `fastify-type-provider-zod` |
| **Validation & Docs** | Zod 4, `@fastify/swagger`, `@fastify/swagger-ui` |
| **Database & Cache** | PostgreSQL 16, Prisma 6, Redis 7 (`ioredis`) |
| **Security** | `@fastify/jwt`, `@fastify/helmet`, `@fastify/cors` |
| **Mail & Integrations** | `imapflow`, `mailparser`, GitHub REST API |
| **Testing & Quality** | Vitest 4, ESLint 9, Prettier 3, Husky, `lint-staged`, Commitlint, Commitizen |
| **Container & CI/CD** | Docker, Docker Compose, GitHub Actions, GHCR, Discord Webhooks |

---

## Project Structure

```text
Qulls-Be/
├── .github/workflows/
│   ├── ci-cd.yml           # CI checks (Postgres + Vitest + Build) & GHCR image push
│   └── deploy.yml          # Auto-deploy to VPS via SSH + Prisma sync + Discord alert
├── prisma/                 # Prisma schema, migrations, and seed script
├── src/
│   ├── modules/            # Feature modules (auth, portfolio, projects, finance, etc.)
│   ├── app.ts              # Fastify app bootstrap, plugins, and route registration
│   └── server.ts           # Server entrypoint
├── tests/                  # Integration and unit test suites
├── docker-compose.yml      # Production stack: api, postgres, redis
├── Dockerfile              # Multi-stage production container image
└── package.json
```

---

## Getting Started (Local Development)

### 1. Prerequisites

- **Node.js 22+**
- **PostgreSQL 16** & **Redis 7** (or run via Docker)

### 2. Installation & Environment Setup

```bash
git clone https://github.com/Hychtclyff/Qulls-Be.git
cd Qulls-Be
npm install
cp .env.example .env
```

Update `.env` with your local database, Redis, and secret keys:

| Variable | Description |
| :--- | :--- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | HTTP listen port (default: `4000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string (e.g. `redis://127.0.0.1:6379`) |
| `JWT_SECRET` | Secret key for signing JWT tokens (min. 32 chars) |
| `INTEGRATIONS_ENCRYPTION_KEY` | 32-character key for encrypting integration credentials |
| `FRONTEND_ORIGIN` | Comma-separated allowed CORS origins |
| `ADMIN_USERNAME` | Admin login username |
| `ADMIN_PASSWORD` / `ADMIN_PASSWORD_HASH` | Admin password or precomputed `scrypt:<salt>:<hash>` |
| `GITHUB_USERNAME` | GitHub username for repository module |
| `GITHUB_TOKEN` | *(Optional)* GitHub PAT for higher API rate limits |

### 3. Database Setup & Run

```bash
npx prisma generate
npx prisma migrate dev
npm run db:seed
npm run dev
```

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start development server with hot-reload (`tsx watch`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Start compiled production server (`node dist/server.js`) |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the codebase |
| `npm test` | Run Vitest test suite (`vitest run`) |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Run Prisma development migrations |
| `npm run db:deploy` | Apply pending migrations in production |
| `npm run db:seed` | Seed initial database records |
| `npm run commit` | Interactive Conventional Commits prompt (`commitizen`) |

---

## CI/CD & DevOps Pipeline

Every push and pull request is validated automatically using **two dedicated GitHub Actions workflows**:

```mermaid
flowchart TD
    Push["git push / PR to main"] --> CI["ci-cd.yml: CI Job"]
    CI --> PG["Spin up postgres:16-alpine<br/>(pg_isready healthcheck)"]
    PG --> Checks["npm ci → prisma generate → prisma db push<br/>typecheck → lint → Vitest → tsc build"]
    Checks -->|On push to main| GHCR["ci-cd.yml: Docker CD<br/>Buildx + GHA Cache → Push to GHCR"]

    PushMain["git push to main"] --> Deploy["deploy.yml: Auto Deploy Backend"]
    Deploy --> SSH["SSH to VPS (appleboy/ssh-action)"]
    SSH --> VPS["git pull origin main<br/>docker compose up -d --build<br/>prisma db push --skip-generate<br/>docker image prune -f"]
    VPS --> Discord["Notify Discord Webhook<br/>(Success / Failure Status)"]
```

### 1. Continuous Integration & Container Registry (`.github/workflows/ci-cd.yml`)

- **Concurrency Control**: Cancels superseded runs on the same branch (`be-ci-${{ github.ref }}`).
- **Ephemeral Test Database**: Launches a `postgres:16-alpine` service container with healthchecks and pushes the Prisma schema before running Vitest, ensuring database-backed modules (such as `repository` and `error-logs`) are tested against a real PostgreSQL engine.
- **Quality Gates**: Enforces `typecheck`, `eslint`, `vitest`, and `tsc` production build before any image is built.
- **GHCR Publishing**: On pushes to `main`/`master`, builds and pushes tagged images (`latest` and commit SHA) to `ghcr.io/<owner>/qulls-be` using Docker Buildx and GitHub Actions layer caching (`type=gha`).

### 2. Automated VPS Deployment (`.github/workflows/deploy.yml`)

- **Push-to-Deploy**: Automatically connects to the production VPS via SSH on every push to `main`.
- **Atomic Container Rollout**: Pulls latest commits, rebuilds and recreates containers with `docker compose up -d --build`, applies Prisma schema updates inside the `api` container, and cleans up dangling images (`docker image prune -f`).
- **Real-Time Observability**: Sends an immediate status alert (`✅ Deploy Berhasil` or `❌ Deploy Gagal`) with repository name and commit SHA to Discord (`if: always()`).

### Required GitHub Secrets (`deploy.yml`)

Configure these secrets in **GitHub Repository → Settings → Secrets and variables → Actions**:

| Secret | Description |
| :--- | :--- |
| `VPS_HOST` | Production VPS IP address or hostname |
| `VPS_USER` | SSH deployment user on the VPS |
| `VPS_SSH_KEY` | Private Ed25519 SSH deploy key authorized on the VPS |
| `DISCORD_WEBHOOK_URL` | Discord channel webhook URL for deployment notifications |

---

## Production Deployment (Docker Compose)

```bash
docker compose up -d --build
docker compose exec -T api npx prisma db push --skip-generate
```

The `api` container binds to `127.0.0.1:4000:4000` (exposed externally only through Nginx HTTPS) and includes an automated healthcheck against `GET /api/v1/`.

---

## Code Quality & Git Hooks

- **Husky + `lint-staged`**: Automatically formats (`prettier --write`) and lints (`eslint --fix`) staged `.ts` files before commit.
- **Commitlint**: Enforces [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:`, etc.) on every commit message.
