import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";

const ALLOWED_EXTENSIONS = [".pdf", ".txt", ".md"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export default function UploadPage() {
  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);
  const [mode, setMode] = useState("file");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [file, setFile] = useState(null);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  function handleFileChange(selectedFile) {
    setError("");
    if (!selectedFile) {
      setFile(null);
      return;
    }
    const lowerName = (selectedFile.name || "").toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasAllowedExt) {
      setFile(null);
      setError("Unsupported file type. Only PDF, TXT, and MD files are allowed.");
      return;
    }
    if (selectedFile.size > MAX_FILE_BYTES) {
      setFile(null);
      setError("File is too large. Maximum allowed size is 5 MB.");
      return;
    }
    setFile(selectedFile);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (mode === "file" && !file) {
      return setError("Please select a PDF, TXT, or Markdown file to upload.");
    }
    if (mode === "text" && !content.trim()) {
      return setError("Please enter your study note content.");
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("title", title.trim() || (file ? file.name.replace(/\.[^.]+$/, "") : "Untitled Note"));
      formData.append("subject", subject.trim() || "General");
      if (mode === "file" && file) {
        formData.append("file", file);
      } else {
        formData.append("content", content.trim());
      }

      const data = await apiRequest("/materials/upload", {
        method: "POST",
        body: formData,
      });

      setSuccess(
        `Uploaded "${data.material?.title || title}" (${data.material?.chunkCount || 1} chunks processed).`
      );
      redirectTimerRef.current = setTimeout(() => navigate("/materials"), 900);
    } catch (err) {
      setError(err.message || "Upload failed. Please check the file and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page narrow-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">ADD STUDY MATERIAL</p>
          <h1>Upload Notes or Documents</h1>
          <p className="muted-text">
            Supported formats: PDF (`.pdf`), Text (`.txt`), Markdown (`.md`), or direct note entry.
          </p>
        </div>
        <Link to="/materials" className="secondary-btn">Back to Library</Link>
      </div>

      <div className="panel">
        <div className="tab-row">
          <button
            type="button"
            className={`tab-btn ${mode === "file" ? "active" : ""}`}
            onClick={() => {
              setMode("file");
              setError("");
            }}
          >
            Upload Document (PDF / TXT / MD)
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === "text" ? "active" : ""}`}
            onClick={() => {
              setMode("text");
              setError("");
            }}
          >
            Paste / Write Study Notes
          </button>
        </div>

        {error && <div className="alert error" role="alert">{error}</div>}
        {success && <div className="alert success" role="status">{success}</div>}

        <form onSubmit={handleSubmit} className="stack-form">
          <label htmlFor="mat-title">Material Title</label>
          <input
            id="mat-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Database Normalization Notes"
            maxLength={120}
            required={mode === "text"}
          />

          <label htmlFor="mat-subject">Subject / Topic</label>
          <input
            id="mat-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. DBMS, Java Programming, Computer Networks"
            maxLength={60}
          />

          {mode === "file" ? (
            <>
              <label htmlFor="mat-file">Choose Document</label>
              <div className="file-dropzone">
                <input
                  id="mat-file"
                  type="file"
                  accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                />
                <p className="muted-text small-copy">
                  {file
                    ? `Selected: ${file.name} (${Math.round(file.size / 1024)} KB)`
                    : "Max file size: 5 MB. Text is extracted, chunked, and indexed for AI retrieval."}
                </p>
              </div>
            </>
          ) : (
            <>
              <label htmlFor="mat-content">Study Notes Content</label>
              <textarea
                id="mat-content"
                rows={10}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste your lecture summary, definitions, or key concepts..."
                maxLength={50000}
                required
              />
              <small className="muted-text">{content.length} / 50,000 characters</small>
            </>
          )}

          <button type="submit" className="primary-btn" disabled={busy}>
            {busy ? "Extracting & Indexing..." : "Upload & Index Material →"}
          </button>
        </form>
      </div>
    </div>
  );
}
