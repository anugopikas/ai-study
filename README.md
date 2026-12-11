# AI Study Assistant (StudyMate AI)

## Final Deployed Project URL

[https://ai-study-nine-ochre.vercel.app/](https://ai-study-nine-ochre.vercel.app/)

An intelligent full-stack learning platform built with **React + Vite**, **Node.js + Express**, **MongoDB Atlas**, **Google Gemini (`@google/genai`)**, **Pinecone Vector Database**, and **Redis**.

Students can upload PDFs or study notes, ask questions grounded in their own uploaded materials using Retrieval-Augmented Generation (RAG) with source references, generate difficulty-tailored multiple-choice quizzes, and track academic progress.

---

## Key Features

- **JWT Authentication & Per-User Isolation**: Secure student registration/login with `bcryptjs` password hashing and per-user data isolation in MongoDB, Redis, and Pinecone namespaces.
- **Study Materials Management**: Upload `.pdf`, `.txt`, `.md` files or write notes directly; extract text, split into chunks, and automatically index embeddings.
- **RAG AI Study Chat**: Embeds student questions with Gemini `gemini-embedding-001`, searches Pinecone within the student's private namespace, and generates grounded answers with source document/page references.
- **AI Quiz Generator**: Create 1–10 multiple-choice questions (`easy`, `medium`, `hard`) from an uploaded document; answer keys are hidden until server-side grading, with explanations returned after submission.
- **Dashboard & Learning Progress**: Track total materials, quizzes, average/best scores, recent activity, and attempt history.
- **Redis Caching & AI Rate Limiting**: Caches per-user dashboard stats and material lists with TTL and automatic invalidation on writes. AI endpoints use rate limiting and can handle Redis being unavailable.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router DOM, Vitest |
| Backend | Node.js 22, Express 5, Multer, pdf-parse, Helmet |
| Database | MongoDB Atlas with Mongoose |
| AI & Embeddings | Google Gemini API (`@google/genai`) |
| Vector Database | Pinecone (`@pinecone-database/pinecone`) |
| Caching & Rate Limit | Redis (`ioredis`) |
| Testing | Jest, Supertest, Vitest, React Testing Library |
| DevOps | Docker, GitHub Actions, Vercel frontend, Render backend |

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
│   └── src/
│       ├── app.js
│       ├── config/          # database.js, redis.js
│       ├── controllers/     # auth, material, AI, quiz, dashboard
│       ├── middleware/      # auth, upload, rateLimit, error
│       ├── models/          # User, StudyMaterial, Quiz, QuizAttempt
│       ├── routes/          # auth, material, AI, quiz, dashboard
│       ├── services/        # document, Gemini, Pinecone, RAG, cache
│       └── validators/      # request input validation
│   └── tests/               # Jest and Supertest suites
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/             # centralized fetch and JWT client
│       ├── components/      # Navbar, ProtectedRoute
│       ├── context/         # AuthContext
│       └── pages/           # application pages
├── render.yaml
├── vercel.json
└── README.md
