# AI Study Assistant (StudyMate AI)

An intelligent full-stack learning platform built with **React + Vite**, **Node.js + Express**, **MongoDB Atlas**, **Google Gemini (`@google/genai`)**, **Pinecone Vector Database**, and **Redis**.

Students can upload PDFs or study notes, ask questions grounded in their own uploaded materials using Retrieval-Augmented Generation (RAG) with source references, generate difficulty-tailored multiple-choice quizzes, and track academic progress.

---

## Key Features

- **JWT Authentication & Per-User Isolation**: Secure student registration/login with `bcryptjs` password hashing and per-user data isolation in MongoDB, Redis, and Pinecone namespaces.
- **Study Materials Management**: Upload `.pdf`, `.txt`, `.md` files or write notes directly; extract text, split into chunks, and automatically index embeddings.
- **RAG AI Study Chat**: Embeds student questions with Gemini `gemini-embedding-001`, searches Pinecone within the student's private namespace, and generates grounded answers with source document/page references.
- **AI Quiz Generator**: Create 1–10 multiple-choice questions (`easy`, `medium`, `hard`) from any uploaded document; answer keys are hidden until server-side grading, with full explanations returned on submission.
- **Dashboard & Learning Progress**: Track total materials, total quizzes, average/best scores, recent activity, and attempt history.
- **Redis Caching & AI Rate Limiting**: Caches per-user dashboard stats and material lists with TTL + automatic invalidation on writes, and rate-limits AI endpoints while failing gracefully if Redis is unavailable.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router DOM, Vitest |
| Backend | Node.js 22, Express 5, Multer, pdf-parse, Helmet |
| Database | MongoDB Atlas (Mongoose) |
| AI & Embeddings | Google Gemini API (`@google/genai`) |
| Vector Database | Pinecone (`@pinecone-database/pinecone`) |
| Caching & Rate Limit | Redis (`ioredis`) |
| Testing | Jest, Supertest, Vitest, React Testing Library |
| DevOps | Docker, GitHub Actions, Vercel (Frontend), Render (Backend) |

---

## Project Structure

```text
ai-study-assistant/
├── .github/workflows/ci.yml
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
│   │   ├── config/          # database.js, redis.js
│   │   ├── controllers/     # auth, material, ai, quiz, dashboard
│   │   ├── middleware/      # auth, upload, rateLimit, error
│   │   ├── models/          # User, StudyMaterial, Quiz, QuizAttempt
│   │   ├── routes/          # auth, material, ai, quiz, dashboard
│   │   ├── services/        # document, gemini, pinecone, rag, cache
│   │   └── validators/      # request input validation
│   └── tests/               # Jest + Supertest suites
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/             # centralized fetch + JWT client
│       ├── components/      # Navbar, ProtectedRoute
│       ├── context/         # AuthContext
│       └── pages/           # All 12 application pages
├── render.yaml
├── vercel.json
└── README.md
```

---

## Redis Caching Strategy

1. **Per-User Scoped Keys**:
   - `user:<userId>:materials` (TTL: 300 seconds) caches the student's material metadata list (excluding large document bodies).
   - `user:<userId>:dashboard` (TTL: 120 seconds) caches computed dashboard statistics and recent activity.
   - Sensitive fields (`passwordHash`, JWTs, quiz answer keys) are **never** stored in shared cache keys.
2. **Cache Invalidation**:
   - Uploading or deleting a study material, generating a quiz, or submitting a quiz attempt immediately deletes both `user:<userId>:materials` and `user:<userId>:dashboard`.
3. **AI Rate Limiting**:
   - `ratelimit:ai:<userId>` uses atomic `INCR` + `EXPIRE` (60-second window) to protect `/api/ai/ask` (20 req/min) and `/api/ai/generate-quiz` (10 req/min).
4. **Graceful Degradation**:
   - All Redis operations catch connection errors and fall back to MongoDB or allow requests to proceed so a Redis outage never breaks the application.

---

## Local Development Setup

### 1. Backend
```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit backend/.env with your MONGODB_URI, JWT_SECRET, GEMINI_API_KEY, PINECONE_API_KEY, PINECONE_INDEX, and REDIS_URL
npm run dev
```

### 2. Frontend
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open `http://localhost:3000`. The backend health check runs at `http://localhost:5000/health`.

---

## Running Tests & Docker

```powershell
# Backend tests (Jest + Supertest with mocked external AI/Pinecone/Redis)
cd backend
npm test

# Frontend tests & production build
cd frontend
npm test
npm run build

# Build backend Docker image
cd backend
docker build -t ai-study-assistant-backend .
```

---

## Documentation

Detailed architecture diagrams and workflows are inside [docs/](docs/):
- [System Architecture](docs/system-architecture.md)
- [Database Schema](docs/database-schema.md)
- [API & Redis Caching Flow](docs/api-flow.md)
- [RAG & Quiz Workflow](docs/rag-workflow.md)

---

## Deployment

- **Frontend (Vercel)**: Import `frontend/` as the root directory (`vite build`, output `dist`) and set `VITE_API_URL` to your deployed Render backend URL ending in `/api` (e.g. `https://your-api.onrender.com/api`). `frontend/vercel.json` handles SPA routing rewrites.
- **Backend (Render)**: Use `render.yaml` or deploy `backend/Dockerfile` as a Web Service on Render, and configure `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `PINECONE_API_KEY`, `PINECONE_INDEX`, `REDIS_URL`, and `CLIENT_ORIGIN` in the Render dashboard.
- **GitHub Actions CI/CD**: [.github/workflows/ci.yml](.github/workflows/ci.yml) runs backend Jest tests, frontend Vitest tests, and frontend Vite build on every push/PR, and only triggers optional Render/Vercel deploy hooks after checks pass.
