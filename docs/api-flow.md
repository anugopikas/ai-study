# API Request, Response & Redis Caching Flow

## REST API Endpoints

| Area | Method | Endpoint | Auth | Purpose |
|---|---|---|---|---|
| Health | `GET` | `/health` | Public | Service & dependency status |
| Auth | `POST` | `/api/auth/register` | Public | Register student & issue JWT |
| Auth | `POST` | `/api/auth/login` | Public | Authenticate student & issue JWT |
| Auth | `GET` | `/api/auth/profile` | JWT | Get authenticated student profile |
| Materials | `POST` | `/api/materials/upload` | JWT | Upload PDF/TXT/MD or note + index in Pinecone |
| Materials | `GET` | `/api/materials` | JWT | List student's materials (Redis cached) |
| Materials | `GET` | `/api/materials/:id` | JWT | Get material detail (ownership verified) |
| Materials | `DELETE` | `/api/materials/:id` | JWT | Delete material + Pinecone vectors + cache |
| AI | `POST` | `/api/ai/ask` | JWT + Rate Limit | RAG Q&A with source citations |
| AI | `POST` | `/api/ai/generate-quiz` | JWT + Rate Limit | Generate MCQ quiz (`easy`/`medium`/`hard`) |
| Quizzes | `GET` | `/api/quizzes` | JWT | List quizzes (answer keys hidden) |
| Quizzes | `GET` | `/api/quizzes/:id` | JWT | Fetch quiz for taking (answer keys hidden) |
| Quizzes | `POST` | `/api/quizzes/submit` | JWT | Grade answers server-side & save attempt |
| Quizzes | `GET` | `/api/quizzes/history` | JWT | List student's quiz attempt history |
| Quizzes | `GET` | `/api/quizzes/attempts/:attemptId` | JWT | View graded attempt with explanations |
| Dashboard | `GET` | `/api/dashboard/stats` | JWT | Student stats & progress (Redis cached) |

## Redis Caching & Rate Limiting Flow

```mermaid
flowchart TD
  REQ["Authenticated Request"] --> CHECK{"Route Type?"}
  CHECK -->|"GET /api/dashboard/stats or /api/materials"| CACHE["Check Redis Key\nuser:<id>:dashboard or user:<id>:materials"]
  CACHE -->|"Cache Hit"| HIT["Return Cached JSON"]
  CACHE -->|"Cache Miss or Redis Down"| MONGO["Query MongoDB"]
  MONGO --> STORE["Write Redis with TTL (120s / 300s)"]
  STORE --> RESP["Return JSON Response"]

  CHECK -->|"POST /api/materials/upload, DELETE, or Quiz Submit"| WRITE["Mutate MongoDB"]
  WRITE --> INVAL["Invalidate user:<id>:materials & user:<id>:dashboard"]

  CHECK -->|"POST /api/ai/*"| RL["Redis INCR ratelimit:ai:<userId> (60s window)"]
  RL -->|"> Max Requests"| R429["429 Too Many Requests"]
  RL -->|"Within Limit"| AI["Run Gemini / Pinecone Service"]
```
