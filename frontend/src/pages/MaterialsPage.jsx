import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function MaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadMaterials = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/materials");
      setMaterials(data.materials || data);
    } catch (err) {
      setError(err.message || "Failed to load study materials.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  async function viewMaterial(id) {
    try {
      setError("");
      const data = await apiRequest(`/materials/${id}`);
      setSelected(data.material || data);
    } catch (err) {
      setError(err.message || "Failed to load material details.");
    }
  }

  async function deleteMaterial(id) {
    if (!window.confirm("Delete this study material and its AI search index?")) return;
    try {
      setError("");
      await apiRequest(`/materials/${id}`, { method: "DELETE" });
      setMessage("Study material deleted.");
      if (selected?._id === id) setSelected(null);
      loadMaterials();
    } catch (err) {
      setError(err.message || "Could not delete study material.");
    }
  }

  const filtered = materials.filter((item) =>
    `${item.title} ${item.subject || ""} ${item.fileName || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">STUDY LIBRARY</p>
          <h1>Study Materials ({materials.length})</h1>
          <p className="muted-text">Organize uploaded PDFs and notes, chat with them, or generate quizzes.</p>
        </div>
        <Link to="/upload" className="primary-btn">+ Upload Material</Link>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error" role="alert">{error}</div>}

      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, subject, or file name..."
        />
        <button type="button" className="secondary-btn" onClick={loadMaterials}>
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="loader-card">Loading study materials...</div>
      ) : (
        <div className={`materials-layout ${selected ? "with-detail" : ""}`}>
          <div className="material-cards">
            {filtered.map((item) => (
              <article className="panel material-card" key={item._id}>
                <div className="material-top">
                  <span className="tag purple">{item.subject || "General"}</span>
                  <span className="muted-text small-copy">
                    {item.fileType?.toUpperCase() || "TEXT"} • {item.chunkCount || 1} chunks
                  </span>
                </div>
                <h3>{item.title}</h3>
                <p className="material-preview">{item.preview || item.content?.slice(0, 150) || "No preview available."}</p>
                <div className="material-meta">
                  <small>{new Date(item.createdAt).toLocaleDateString()}</small>
                  <span className={`status-dot ${item.vectorIndexed ? "ready" : "local"}`}>
                    {item.vectorIndexed ? "Vector Indexed" : "Saved"}
                  </span>
                </div>
                <div className="card-actions">
                  <button type="button" className="ghost-btn small" onClick={() => viewMaterial(item._id)}>
                    View
                  </button>
                  <Link to={`/chat?materialId=${item._id}`} className="ghost-btn small">
                    Ask AI
                  </Link>
                  <Link to={`/quizzes/generate?materialId=${item._id}`} className="ghost-btn small">
                    Quiz
                  </Link>
                  <button type="button" className="danger-btn small" onClick={() => deleteMaterial(item._id)}>
                    Delete
                  </button>
                </div>
              </article>
            ))}

            {!filtered.length && (
              <div className="panel empty-state">
                <strong>{search ? "No matching study materials" : "Your library is empty"}</strong>
                <p>Upload a PDF or study note to start using RAG AI chat and quiz generation.</p>
                <Link to="/upload" className="primary-btn">Upload Your First Note →</Link>
              </div>
            )}
          </div>

          {selected && (
            <aside className="panel detail-drawer">
              <div className="section-head">
                <div>
                  <p className="eyebrow">{selected.subject || "STUDY MATERIAL"}</p>
                  <h2>{selected.title}</h2>
                </div>
                <button type="button" className="ghost-btn small" onClick={() => setSelected(null)}>
                  Close
                </button>
              </div>
              <p className="muted-text small-copy">
                File: {selected.fileName || "Typed Note"} • Chunks: {selected.chunkCount || 1} •{" "}
                {selected.pageCount ? `${selected.pageCount} pages` : "Text"}
              </p>
              <div className="material-body">{selected.content}</div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
