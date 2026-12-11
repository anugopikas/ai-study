# System Architecture — AI Study Assistant

## High-Level System Architecture

```mermaid
flowchart TB
  subgraph Client["Frontend (React + Vite on Vercel)"]
    UI["12-Page Educational UI\n(Auth, Dashboard, Materials, Upload, Chat, Quiz, Progress)"]
  end

  subgraph Backend["Backend (Node.js + Express on Render)"]
    MW["Middleware\n(Helmet, CORS, JWT Auth, Multer, Redis Rate Limiter)"]
    CTRL["Controllers & Validators\n(Auth, Materials, AI, Quiz, Dashboard)"]
    SVC["Services\n(Document, Gemini, Pinecone, RAG, Cache)"]
  end

  subgraph Data["Databases & External AI"]
    MONGO[("MongoDB Atlas\nUsers, StudyMaterials, Quizzes, QuizAttempts")]
    REDIS[("Redis\nPer-User Cache & AI Rate Limiting")]
    GEMINI["Google Gemini API\n(gemini-embedding-001 & gemini-3.5-flash-lite)"]
    PINECONE[("Pinecone Vector DB\nPer-User Namespaced Embeddings")]
  end

  UI -->|"REST JSON / Multipart + JWT"| MW
  MW --> CTRL
  CTRL --> SVC
  SVC --> MONGO
  SVC <--> REDIS
  SVC --> GEMINI
  SVC <--> PINECONE
```

## Frontend / Backend Communication

```mermaid
sequenceDiagram
  actor Student
  participant React as React Vite App
  participant API as Express REST API
  participant Auth as JWT Middleware
  participant DB as MongoDB / Redis / AI

  Student->>React: Logs in or registers
  React->>API: POST /api/auth/login
  API->>DB: Verify bcrypt hash
  API-->>React: 200 OK + JWT Token
  React->>API: GET /api/dashboard/stats (Authorization: Bearer JWT)
  API->>Auth: Verify JWT & attach req.user
  Auth->>DB: Check Redis cache -> fallback to MongoDB
  DB-->>API: Dashboard stats JSON
  API-->>React: 200 OK + Stats
```

## Architectural Highlights
- **Modular Monolith**: Organized into `config`, `controllers`, `routes`, `models`, `middleware`, `services`, `validators`, and `tests`.
- **Per-User Data Isolation**: Every MongoDB query filters by `userId`, Redis keys are prefixed with `user:<userId>:`, and Pinecone vectors are stored inside `namespace(userId)`.
- **Graceful Degradation**: If Redis is unreachable, endpoints seamlessly fall back to MongoDB without failing user requests.
