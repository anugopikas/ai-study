# AI Study Assistant (StudyMate AI)

## Final Deployed Project URL

[https://ai-study-nine-ochre.vercel.app/](https://ai-study-nine-ochre.vercel.app/)

An intelligent full-stack learning platform built with **React 19 + Vite**, **Node.js 22 + Express 5**, **MongoDB Atlas**, **Google Gemini (`@google/genai`)**, **Pinecone Vector Database**, and **Redis**.

Students can upload PDFs/TXT/Markdown files or write study notes, edit or delete their materials, ask questions grounded strictly in their own uploaded materials via Retrieval-Augmented Generation (RAG) with source references and persisted per-user chat history, generate difficulty-tailored multiple-choice quizzes, and track academic progress.

---

## Key Features

- **JWT Authentication & Per-User Isolation**: Secure student registration, login, session restoration, and logout (`bcryptjs` password hashing, JWT Bearer auth, Redis token revocation when configured). Every database query, Redis cache key, and Pinecone namespace is strictly scoped to the authenticated student.
- **Study Materials Management**: Create, list, view, edit, and delete `.pdf`, `.txt`, `.md` files or typed study notes; extract text with corrupt-file/size validation, split into chunks, and automatically index/re-index embeddings.
- **Grounded RAG AI Study Chat**: Embeds questions with Gemini `gemini-embedding-001`, searches Pinecone within `namespace(userId)`, and generates source-cited answers with explicit fallback when no relevant material exists. Persists per-user chat history with material filtering and clear-history support.
- **AI Quiz Generator & Server-Side Grading**: Create 1–10 multiple-choice questions (`easy`, `medium`, `hard`) from any non-empty uploaded document; answer keys and explanations are stripped from quiz retrieval endpoints until server-side grading on submission.
- **Dashboard & Learning Progress**: Track total materials, quizzes, average/best scores, recent activity, and detailed attempt reviews.
- **Redis Caching & Rate Limiting**: Caches per-user material lists and dashboard stats with TTL + write invalidation, and rate-limits auth and AI endpoints while failing gracefully if Redis is unavailable.
- **Security & Reliability**: `helmet` HTTP security headers, `1 MB` JSON/urlencoded limits, `5 MB` file upload limit, strict input validation, CORS origin normalization, centralized error handling (400/401/403/404/409/413/429/502/503/504), and provider request timeouts.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, React Router DOM 7, Vitest, Testing Library |
| Backend | Node.js 22, Express 5, Multer 2, pdf-parse, Helmet 8, CORS |
| Database | MongoDB Atlas (Mongoose 9) |
| AI & Embeddings | Google Gemini API (`@google/genai`) |
| Vector Database | Pinecone (`@pinecone-database/pinecone`) |
| Caching & Rate Limit | Redis (`ioredis`) |
| Testing | Jest 30, Supertest 7, Vitest 3 |
| DevOps | Docker, GitHub Actions, Vercel (Frontend), Render (Backend) |

---

## Project Structure

```text
ai-study-assistant/
├── .github/workflows/ci.yml        # CI checks (backend & frontend) + gated deploy hooks
├── docs/
│   ├── system-architecture.md
│   ├── database-schema.md
│   ├── api-flow.md
│   └── rag-workflow.md
├── backend/
│   ├── Dockerfile
│   ├── .env.example
│   ├── package.json
│   ├── server.js
│   ├── src/
│   │   ├── app.js
│   │   ├── config/                 # database.js, redis.js
│   │   ├── controllers/            # auth, material, ai, quiz, dashboard
│   │   ├── middleware/             # auth, upload, rateLimit, error
│   │   ├── models/                 # User, StudyMaterial, ChatMessage, Quiz, QuizAttempt
│   │   ├── routes/                 # auth, material, ai, quiz, dashboard
│   │   ├── services/               # document, gemini, pinecone, rag, cache
│   │   └── validators/             # request input validation
│   └── tests/                      # Jest + Supertest suites
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json                 # Vercel Vite build & SPA rewrite config
│   ├── vite.config.js
│   └── src/
│       ├── api/                    # centralized fetch client + token storage
│       ├── components/             # Navbar, ProtectedRoute
│       ├── context/                # AuthContext
│       └── pages/                  # 12 application pages
├── sample-materials/               # Sample study notes for local testing
├── render.yaml                     # Render Docker web service blueprint
└── README.md
```

---

## Environment Variables

Secrets are stored in `.env` files (ignored by Git) and hosting dashboards—never commit real credentials.

### Backend (`backend/.env`, see `backend/.env.example`)
| Variable | Required | Description |
|---|---|---|
| `PORT` | No (default `5000`) | HTTP server port |
| `CLIENT_ORIGIN` | Yes in prod | Comma-separated allowed frontend origins (e.g. `https://your-app.vercel.app`) |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Long random signing secret for JWTs |
| `JWT_EXPIRES_IN` | No (default `7d`) | JWT lifetime |
| `GEMINI_API_KEY` | For AI/RAG/Quiz | Google Gemini API key |
| `GEMINI_MODEL` | No (default `gemini-3.5-flash-lite`) | Gemini generative model |
| `GEMINI_EMBEDDING_MODEL` | No (default `gemini-embedding-001`) | Gemini embedding model |
| `PINECONE_API_KEY` | For RAG indexing/search | Pinecone API key |
| `PINECONE_INDEX` | For RAG indexing/search | Pinecone index name (cosine, 768 dimensions) |
| `PINECONE_DIMENSION` | No (default `768`) | Embedding vector dimension |
| `REDIS_URL` | Recommended | Redis connection string (`redis://...` or `rediss://...`) |

### Frontend (`frontend/.env`, see `frontend/.env.example`)
| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | Yes in prod | Backend API base URL ending in `/api` (local: `http://localhost:5000/api`, prod: `https://<your-render-service>.onrender.com/api`) |

---

## Local Development Setup (Windows PowerShell)

### 1. Backend
```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit backend\.env with your MONGODB_URI, JWT_SECRET, GEMINI_API_KEY, PINECONE_API_KEY, PINECONE_INDEX, and REDIS_URL
npm run dev
```

### 2. Frontend (new terminal)
```powershell
cd frontend
npm install
Copy-Item .env.example .env
# Ensure frontend\.env contains VITE_API_URL=http://localhost:5000/api
npm run dev
```

Open `http://localhost:3000`.
- Backend liveness check: `http://localhost:5000/health`
- Backend readiness check: `http://localhost:5000/health/ready`

---

## API Routes & Authentication

All routes except `/`, `/health`, `/health/ready`, `/api/auth/register`, and `/api/auth/login` require `Authorization: Bearer <token>`.

- **Health**: `GET /health`, `GET /health/ready`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/profile`
- **Materials**: `POST /api/materials/upload`, `GET /api/materials`, `GET /api/materials/:id`, `PUT /api/materials/:id`, `PATCH /api/materials/:id`, `DELETE /api/materials/:id`
- **AI & Chat**: `POST /api/ai/ask`, `GET /api/ai/history`, `DELETE /api/ai/history`, `POST /api/ai/generate-quiz`
- **Quizzes**: `GET /api/quizzes`, `GET /api/quizzes/:id`, `POST /api/quizzes/submit`, `GET /api/quizzes/history`, `GET /api/quizzes/attempts/:attemptId`
- **Dashboard**: `GET /api/dashboard/stats`

---

## Database Schema & Architecture

Detailed diagrams and schemas are in `docs/`:
- [System Architecture](docs/system-architecture.md)
- [Database Schema](docs/database-schema.md)
- [API & Redis Caching Flow](docs/api-flow.md)
- [RAG & Quiz Workflow](docs/rag-workflow.md)

---

## Redis Caching & Rate-Limiting Strategy

1. **Per-User Cache Keys**:
   - `user:<userId>:materials` (TTL: 300s) caches material metadata lists (without full document bodies).
   - `user:<userId>:dashboard` (TTL: 120s) caches dashboard statistics and recent activity.
   - `blacklist:token:<sha256>` revokes logged-out JWTs for their remaining TTL.
2. **Cache Invalidation**:
   - Creating, editing, or deleting a study material, generating a quiz, or submitting a quiz attempt invalidates `user:<userId>:materials` and `user:<userId>:dashboard`.
3. **Rate Limiting**:
   - `ratelimit:ai-ask:<userId>` (20 req / 60s) on `POST /api/ai/ask`
   - `ratelimit:ai-quiz:<userId>` (10 req / 60s) on `POST /api/ai/generate-quiz`
   - `ratelimit:auth:<ip>` (30 req / 60s) on `POST /api/auth/register` and `POST /api/auth/login`
4. **Graceful Degradation**:
   - Redis operations use short timeouts (1.5s) and cooldown backoff; if Redis is unavailable, requests fall back to MongoDB or proceed without blocking users.

---

## Testing, Audits & Production Builds

```powershell
# Backend syntax check & Jest + Supertest suite (mocked DB/AI/Pinecone/Redis)
cd backend
npm run check
npm test

# Frontend Vitest suite & Vite production build
cd ..\frontend
npm test
npm run build

# Dependency security audit (requires internet access to npm registry)
cd ..\backend
npm audit --omit=dev
cd ..\frontend
npm audit --omit=dev
```

Note on dependency audits: `npm audit` could not connect to `registry.npmjs.org` inside the offline sandbox environment; run `npm audit --omit=dev` locally or in CI with network access to review advisories.

---

## Deployment (Render + Vercel + GitHub Actions)

### 1. Backend on Render
Use `render.yaml` (or create a Docker Web Service in the Render dashboard):
- **Root Directory**: `backend`
- **Runtime**: Docker (`./Dockerfile`)
- **Health Check Path**: `/health`
- **Environment Variables to set in Render Dashboard**:
  - `NODE_ENV=production`
  - `PORT=5000`
  - `CLIENT_ORIGIN=https://<your-vercel-domain>.vercel.app` (exact Vercel origin, no trailing slash)
  - `MONGODB_URI=<your-mongodb-atlas-uri>`
  - `JWT_SECRET=<long-random-secret>`
  - `JWT_EXPIRES_IN=7d`
  - `GEMINI_API_KEY=<your-gemini-key>`
  - `GEMINI_MODEL=gemini-3.5-flash-lite`
  - `GEMINI_EMBEDDING_MODEL=gemini-embedding-001`
  - `PINECONE_API_KEY=<your-pinecone-key>`
  - `PINECONE_INDEX=<your-pinecone-index-name>`
  - `PINECONE_DIMENSION=768`
  - `REDIS_URL=<your-redis-url>`

### 2. Frontend on Vercel
Import the repository in Vercel with:
- **Root Directory**: `frontend`
- **Framework Preset**: Vite (configured in `frontend/vercel.json`)
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variable to set in Vercel Dashboard**:
  - `VITE_API_URL=https://<your-render-service>.onrender.com/api`

After deploying Vercel, verify its exact `https://...vercel.app` URL is listed in Render's `CLIENT_ORIGIN` environment variable.

### 3. CI-Gated Deployments (`.github/workflows/ci.yml`)
Every push/PR runs backend `npm run check` + `npm test`, frontend `npm run test:ci`, and frontend `npm run build`. The `deploy` job triggers `RENDER_DEPLOY_HOOK_URL` and `VERCEL_DEPLOY_HOOK_URL` (optional GitHub repository secrets) **only** after all checks pass on `main`.
