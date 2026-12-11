# RAG & Quiz Generation Workflow

## Retrieval-Augmented Generation (RAG) Pipeline

```mermaid
flowchart LR
  subgraph Ingestion["1. Document Ingestion (POST /api/materials/upload)"]
    UP["PDF / TXT / MD / Note"] --> VAL["Multer & Input Validation"]
    VAL --> EXT["Extract Text\n(pdf-parse / UTF-8)"]
    EXT --> CHUNK["Split into Chunks\n(800 chars, 120 overlap, pageNumber)"]
    CHUNK --> EMB1["Gemini Embeddings\n(gemini-embedding-001)"]
    EMB1 --> PC1[("Pinecone Upsert\nnamespace(userId)")]
    CHUNK --> MDB[("MongoDB StudyMaterial")]
  end

  subgraph Retrieval["2. Question Answering (POST /api/ai/ask)"]
    Q["Student Question"] --> EMB2["Gemini Question Embedding"]
    EMB2 --> PC2[("Pinecone Query\nnamespace(userId) + optional materialId filter")]
    PC2 --> CHECK{"Relevant Chunks Found?"}
    CHECK -->|"No"| EMPTY["Return Honest Fallback:\nNo relevant info found"]
    CHECK -->|"Yes"| LLM["Gemini Generative Model\n(Context + Strict Grounding Prompt)"]
    LLM --> ANS["Return Answer + Source Citations\n(Title, Page, Chunk, Excerpt)"]
  end
```

## Security & Grounding Guarantees
- **No Cross-User Leakage**: Pinecone queries run inside `index.namespace(userId)` and verify `materialId` ownership in MongoDB before retrieval.
- **No Hallucinations**: When retrieval returns no relevant chunks, the API responds directly without asking Gemini to guess.
- **Vector Cleanup**: Deleting a study material removes its stored `vectorIds` from Pinecone as well as its MongoDB record.
- **Quiz Answer Protection**: `answerIndex` and `explanation` are stored in MongoDB and stripped from `POST /api/ai/generate-quiz`, `GET /api/quizzes`, and `GET /api/quizzes/:id` responses until `POST /api/quizzes/submit`.
