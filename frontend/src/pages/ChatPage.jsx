import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function ChatPage() {
  const [searchParams] = useSearchParams();
  const [materials, setMaterials] = useState([]);
  const [materialId, setMaterialId] = useState(searchParams.get("materialId") || "");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoadingMaterials(true);
    apiRequest("/materials")
      .then((data) => {
        if (!active) return;
        const list = data.materials || data;
        setMaterials(list);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load study materials.");
      })
      .finally(() => {
        if (active) setLoadingMaterials(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const query = materialId ? `?materialId=${encodeURIComponent(materialId)}` : "";
      const data = await apiRequest(`/ai/history${query}`);
      setMessages(data.messages || []);
    } catch {
      // Keep chat usable even if history fetch fails
    } finally {
      setLoadingHistory(false);
    }
  }, [materialId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleClearHistory() {
    try {
      setError("");
      const query = materialId ? `?materialId=${encodeURIComponent(materialId)}` : "";
      await apiRequest(`/ai/history${query}`, { method: "DELETE" });
      setMessages([]);
    } catch (err) {
      setError(err.message || "Could not clear chat history.");
    }
  }

  async function handleAsk(event) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;

    setError("");
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setQuestion("");
    setBusy(true);

    try {
      const payload = {
        question: trimmed,
        ...(materialId ? { materialId } : {}),
      };
      const data = await apiRequest("/ai/ask", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.answer,
          sources: data.sources || [],
          grounded: data.grounded !== false,
        },
      ]);
    } catch (err) {
      setError(err.message || "AI service is currently unavailable.");
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: err.message || "Could not get an answer right now. Please try again later.",
          isError: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">RAG STUDY ASSISTANT</p>
          <h1>AI Study Chat</h1>
          <p className="muted-text">
            Ask questions about your uploaded materials. Answers are grounded in retrieved chunks with references.
          </p>
        </div>
        <div className="header-actions">
          {messages.length > 0 && (
            <button type="button" className="ghost-btn" onClick={handleClearHistory} disabled={busy}>
              Clear History
            </button>
          )}
          <Link to="/upload" className="secondary-btn">+ Add More Notes</Link>
        </div>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}

      <div className="panel chat-shell">
        <div className="chat-controls">
          <label htmlFor="chat-material">Scope search to:</label>
          <select
            id="chat-material"
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            disabled={loadingMaterials}
          >
            <option value="">All my uploaded study materials</option>
            {materials.map((item) => (
              <option key={item._id} value={item._id}>
                {item.title} ({item.subject || "General"})
              </option>
            ))}
          </select>
        </div>

        <div className="chat-thread" aria-live="polite">
          {loadingHistory ? (
            <div className="loader-card">Loading conversation history...</div>
          ) : (
            !messages.length && (
              <div className="empty-state">
                <strong>Ask anything from your notes</strong>
                <p>Try: “What is normalization in DBMS?” or “Summarize key OOP concepts from my Java notes.”</p>
              </div>
            )
          )}

          {messages.map((msg, idx) => (
            <div key={msg._id || idx} className={`chat-bubble ${msg.role} ${msg.isError ? "error-bubble" : ""}`}>
              <div className="bubble-role">{msg.role === "user" ? "You" : "StudyMate AI"}</div>
              <p className="bubble-text">{msg.text}</p>
              {msg.sources?.length > 0 && (
                <div className="sources-box">
                  <strong>Referenced Sources:</strong>
                  <ul>
                    {msg.sources.map((src, sIdx) => (
                      <li key={sIdx}>
                        <span className="source-title">{src.title}</span>
                        {src.pageNumber ? ` • Page ${src.pageNumber}` : ""}
                        {typeof src.chunkIndex === "number" ? ` • Chunk ${src.chunkIndex + 1}` : ""}
                        {src.excerpt ? <p className="source-excerpt">“{src.excerpt}”</p> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div className="chat-bubble assistant">
              <div className="bubble-role">StudyMate AI</div>
              <p className="bubble-text">Searching your study materials and composing a grounded answer...</p>
            </div>
          )}
        </div>

        <form onSubmit={handleAsk} className="chat-input-row">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about your uploaded study materials..."
            maxLength={1000}
            required
            disabled={busy}
          />
          <button type="submit" className="primary-btn" disabled={busy || loadingMaterials || !materials.length}>
            {busy ? "Thinking..." : "Ask AI →"}
          </button>
        </form>
        {!loadingMaterials && !materials.length && (
          <p className="muted-text small-copy">
            You haven&apos;t uploaded any study materials yet. <Link to="/upload">Upload notes first</Link>.
          </p>
        )}
      </div>
    </div>
  );
}
