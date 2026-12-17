# PostPilot: AI Social Media Content & Publishing Automation

Businesses can generate social media posts with AI, review and approve them, and publish or schedule them.

- **Live app:** https://social-ai-production-dc8f6a11.up.railway.app/
- **Demo video:** https://www.loom.com/share/c3356fc17fea4e8ca49110b72438dd89
- **Login:** not required

> Publishing uses a **mock provider**. Nothing is posted to real Facebook or Instagram accounts.

## Features

- Generates a caption, hashtags and call to action from business details, topic, audience and tone
- Edit and regenerate content
- Warns about unsupported claims (for example "best" or "guaranteed")
- Approve and reject, with approval history. Editing or regenerating resets a post to draft
- Immediate and scheduled publishing to Facebook or Instagram (mock)
- Background jobs with automatic retries and duplicate protection
- Dashboard with counts, a weekly calendar, job details and history

## Tech stack

Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL (Neon), Prisma, Redis, BullMQ, LangGraph.js, Google Gemini, Zod, Vitest, Docker, Railway.

## Architecture

```mermaid
flowchart LR
  UI[Next.js dashboard] --> API[API routes]
  API --> AI[LangGraph: generate, then validate]
  AI --> G[Gemini]
  API --> DB[(PostgreSQL)]
  API --> Q[(Redis / BullMQ)]
  Q --> W[Worker]
  W --> M[Mock publisher]
  W --> DB
```

The web app and the worker run as separate services from the same codebase.

## Reliability

- **Approval gate:** the publish API rejects unapproved posts, and the worker checks again before publishing. A scheduled post edited before its time will fail instead of publishing.
- **Retries:** 3 attempts with exponential backoff.
- **Idempotency:** one job per post and platform, using a unique key in the database and the same BullMQ job ID.

## Data model

- `Post`: business inputs, generated content and review status
- `Approval`: history of approve, reject, edit and regenerate actions
- `PublishJob`: platform, status, schedule, attempts, error and idempotency key

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/posts` | List posts with jobs and history |
| POST | `/api/posts` | Generate a post |
| PATCH | `/api/posts/:id` | Approve, reject or edit |
| POST | `/api/posts/:id/regenerate` | Regenerate content |
| POST | `/api/posts/:id/publish` | Publish now or schedule |

## Run locally

Requires Node.js 22.12+, a PostgreSQL database and Redis.

```bash
git clone https://github.com/logicscienc/social-ai.git
cd social-ai
npm install
```

Create a `.env` file:

```
DATABASE_URL=your-postgres-connection-string
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-3.5-flash-lite
REDIS_URL=redis://localhost:6379
# Optional: share of mock publishes that fail (0 to 1, default 0.2)
MOCK_FAIL_RATE=0.2
```

```bash
npx prisma migrate deploy
npx prisma generate
npm run dev                              # terminal 1: web app
npx tsx --env-file=.env src/worker.ts    # terminal 2: worker
```

## Deployment

Deployed on Railway with three services:

1. **Redis**
2. **Web:** built from the `Dockerfile`, which runs migrations and starts Next.js
3. **Worker:** same repository, with the start command `npx tsx src/worker.ts`

## Tests

```bash
npx vitest run
```

The current tests cover claim validation.

## Known limitations and next steps

- Claim validation is keyword based and can miss or over-flag claims. A second AI fact-check step would improve it.
- No authentication, so all visitors share the same data.
- A post can be published only once per platform.
- Tests for approval, retries and duplicate protection are still to be added.
- Real Facebook and Instagram API integration is not included.

## AI assistance

AI coding tools were used while building this project.
