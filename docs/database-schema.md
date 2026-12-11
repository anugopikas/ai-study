# Database Schema — MongoDB Atlas & Pinecone

## Entity-Relationship Diagram

```mermaid
erDiagram
  USERS ||--o{ STUDY_MATERIALS : owns
  USERS ||--o{ QUIZZES : creates
  USERS ||--o{ QUIZ_ATTEMPTS : submits
  USERS ||--o{ CHAT_MESSAGES : sends
  STUDY_MATERIALS ||--o{ QUIZZES : source_for
  QUIZZES ||--o{ QUIZ_ATTEMPTS : evaluated_in

  USERS {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    date createdAt
    date updatedAt
  }

  STUDY_MATERIALS {
    ObjectId _id PK
    ObjectId userId FK
    string title
    string subject
    string fileName
    string fileType
    string content
    string preview
    number pageCount
    number chunkCount
    boolean vectorIndexed
    string[] vectorIds
    date createdAt
    date updatedAt
  }

  CHAT_MESSAGES {
    ObjectId _id PK
    ObjectId userId FK
    ObjectId materialId FK
    string role
    string text
    array sources
    boolean grounded
    date createdAt
    date updatedAt
  }

  QUIZZES {
    ObjectId _id PK
    ObjectId userId FK
    ObjectId materialId FK
    string title
    string difficulty
    array questions
    date createdAt
    date updatedAt
  }

  QUIZ_ATTEMPTS {
    ObjectId _id PK
    ObjectId userId FK
    ObjectId quizId FK
    number[] answers
    number score
    number total
    number percentage
    date createdAt
    date updatedAt
  }
```

## Storage Split
- **MongoDB Atlas (Mongoose)**: Stores relational metadata, user accounts (`bcryptjs` hashes), extracted study material text, per-user chat history, generated quizzes (including `answerIndex` and `explanation` kept private on the server until submission), and attempt history. Compound indexes on `{ userId: 1, createdAt: -1 }` optimize per-user queries.
- **Pinecone Vector Database**: Stores chunk embeddings (`gemini-embedding-001`, 768 dimensions) inside user-specific namespaces (`namespace(userId)`) with metadata (`userId`, `materialId`, `title`, `chunkIndex`, `pageNumber`, `text`).
