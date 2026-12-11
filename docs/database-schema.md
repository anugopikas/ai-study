# Database Schema — MongoDB Atlas & Pinecone

## Entity-Relationship Diagram

```mermaid
erDiagram
  USERS ||--o{ STUDY_MATERIALS : owns
  USERS ||--o{ QUIZZES : creates
  USERS ||--o{ QUIZ_ATTEMPTS : submits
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
- **MongoDB Atlas (Mongoose)**: Stores relational metadata, user accounts (`bcryptjs` hashes), extracted study material text, generated quizzes (including `answerIndex` and `explanation` kept private on the server until submission), and attempt history.
- **Pinecone Vector Database**: Stores chunk embeddings (`gemini-embedding-001`, 768 dimensions) inside user-specific namespaces (`namespace(userId)`) with metadata (`userId`, `materialId`, `title`, `chunkIndex`, `pageNumber`, `text`).
