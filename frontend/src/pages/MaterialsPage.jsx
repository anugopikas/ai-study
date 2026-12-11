import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function MaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: "", subject: "", content: "" });
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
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

  async function viewMaterial(id, openEdit = false) {
    try {
      setError("");
      setMessage("");
      setLoadingDetail(true);
      const data = await apiRequest(`/materials/${id}`);
      const detail = data.material || data;
      setSelected(detail);
      setEditForm({
        title: detail.title || "",
        subject: detail.subject || "General",
        content: detail.content || "",
      });
      setEditing(openEdit);
    } catch (err) {
      setError(err.message || "Failed to load material details.");
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!selected) return;
    if (!editForm.title.trim()) {
      return setError("Title cannot be empty.");
    }
    if (!editForm.content.trim()) {
      return setError("Content cannot be empty.");
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");
      const data = await apiRequest(`/materials/${selected._id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: editForm.title.trim(),
          subject: editForm.subject.trim() || "General",
          content: editForm.content.trim(),
        }),
      });
      const updated = data.material || data;
      setSelected(updated);
      setMaterials((prev) => prev.map((m) => (m._id === updated._id ? { ...m, ...updated } : m)));
      setEditing(false);
      setMessage("Study material updated successfully.");
    } catch (err) {
      setError(err.message || "Could not update study material.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteMaterial(id) {
    try {
      setError("");
      setMessage("");
      setDeletingId(id);
      await apiRequest(`/materials/${id}`, { method: "DELETE" });
      setMessage("Study material deleted.");
      if (selected?._id === id) {
        setSelected(null);
        setEditing(false);
      }
      setConfirmDeleteId(null);
      setMaterials((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message || "Could not delete study material.");
    } finally {
      setDeletingId(null);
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
          <p className="muted-text">Organize uploaded PDFs and notes, edit content, chat with AI, or generate quizzes.</p>
        </div>
        <Link to="/upload" className="primary-btn">+ Upload Material</Link>
      </div>

      {message && <div className="alert success" role="status">{message}</div>}
      {error && <div className="alert error" role="alert">{error}</div>}

      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, subject, or file name..."
        />
        <button type="button" className="secondary-btn" onClick={loadMaterials} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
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
                  <button type="button" className="ghost-btn small" onClick={() => viewMaterial(item._id, false)}>
                    View
                  </button>
                  <button type="button" className="ghost-btn small" onClick={() => viewMaterial(item._id, true)}>
                    Edit
                  </button>
                  <Link to={`/chat?materialId=${item._id}`} className="ghost-btn small">
                    Ask AI
                  </Link>
                  <Link to={`/quizzes/generate?materialId=${item._id}`} className="ghost-btn small">
                    Quiz
                  </Link>
                  {confirmDeleteId === item._id ? (
                    <>
                      <button
                        type="button"
                        className="danger-btn small"
                        disabled={deletingId === item._id}
                        onClick={() => deleteMaterial(item._id)}
                      >
                        {deletingId === item._id ? "Deleting..." : "Confirm"}
                      </button>
                      <button
                        type="button"
                        className="ghost-btn small"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="danger-btn small"
                      onClick={() => setConfirmDeleteId(item._id)}
                    >
                      Delete
                    </button>
                  )}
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
                  <h2>{editing ? "Edit Study Material" : selected.title}</h2>
                </div>
                <div className="card-actions">
                  {!editing && (
                    <button
                      type="button"
                      className="secondary-btn small"
                      onClick={() => {
                        setEditForm({
                          title: selected.title || "",
                          subject: selected.subject || "General",
                          content: selected.content || "",
                        });
                        setEditing(true);
                      }}
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    className="ghost-btn small"
                    onClick={() => {
                      setSelected(null);
                      setEditing(false);
                    }}
                  >
                    Close
                  </button>
                </div>
              </div>

              {loadingDetail ? (
                <div className="loader-card">Loading material details...</div>
              ) : editing ? (
                <form onSubmit={handleSaveEdit} className="stack-form">
                  <label htmlFor="edit-mat-title">Title</label>
                  <input
                    id="edit-mat-title"
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
                    maxLength={120}
                    required
                  />

                  <label htmlFor="edit-mat-subject">Subject</label>
                  <input
                    id="edit-mat-subject"
                    type="text"
                    value={editForm.subject}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, subject: e.target.value }))}
                    maxLength={60}
                  />

                  <label htmlFor="edit-mat-content">Content</label>
                  <textarea
                    id="edit-mat-content"
                    rows={10}
                    value={editForm.content}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, content: e.target.value }))}
                    maxLength={500000}
                    required
                  />

                  <div className="card-actions">
                    <button type="submit" className="primary-btn small" disabled={saving}>
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                    <button
                      type="button"
                      className="ghost-btn small"
                      disabled={saving}
                      onClick={() => setEditing(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <p className="muted-text small-copy">
                    File: {selected.fileName || "Typed Note"} • Chunks: {selected.chunkCount || 1} •{" "}
                    {selected.pageCount ? `${selected.pageCount} pages` : "Text"}
                  </p>
                  <div className="material-body">{selected.content}</div>
                </>
              )}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
