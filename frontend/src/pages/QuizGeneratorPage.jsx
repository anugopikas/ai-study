import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function QuizGeneratorPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [materials, setMaterials] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [materialId, setMaterialId] = useState(searchParams.get("materialId") || "");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        setLoading(true);
        const [matRes, quizRes] = await Promise.all([
          apiRequest("/materials"),
          apiRequest("/quizzes"),
        ]);
        if (!active) return;
        const matList = matRes.materials || matRes;
        setMaterials(matList);
        setQuizzes(quizRes.quizzes || quizRes);
        setMaterialId((prev) => prev || matList[0]?._id || "");
      } catch (err) {
        if (active) setError(err.message || "Failed to load materials or quizzes.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  async function handleGenerate(event) {
    event.preventDefault();
    if (!materialId) {
      return setError("Please upload and select a study material first.");
    }
    setError("");
    setBusy(true);
    try {
      const data = await apiRequest("/ai/generate-quiz", {
        method: "POST",
        body: JSON.stringify({
          materialId,
          count: Number(count),
          difficulty,
        }),
      });
      const created = data.quiz || data;
      navigate(`/quizzes/${created._id}`);
    } catch (err) {
      setError(err.message || "Could not generate quiz. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">PRACTICE & ASSESS</p>
          <h1>Quiz Generator</h1>
          <p className="muted-text">
            Choose a study document, number of questions, and difficulty level to generate an AI quiz.
          </p>
        </div>
        <Link to="/progress" className="secondary-btn">View Attempt History</Link>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}

      {loading ? (
        <div className="loader-card">Loading your study materials and quizzes...</div>
      ) : (
        <div className="dashboard-grid">
          <div className="panel">
            <h2>Create a New Quiz</h2>
            <form onSubmit={handleGenerate} className="stack-form">
              <label htmlFor="quiz-material">Select Study Material</label>
              <select
                id="quiz-material"
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                required
              >
                <option value="">Choose a document...</option>
                {materials.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.title} ({item.subject || "General"})
                  </option>
                ))}
              </select>

              <label htmlFor="quiz-count">Number of Questions (1–10)</label>
              <input
                id="quiz-count"
                type="number"
                min={1}
                max={10}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                required
              />

              <label htmlFor="quiz-difficulty">Difficulty Level</label>
              <select
                id="quiz-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="easy">Easy — Core definitions & recall</option>
                <option value="medium">Medium — Understanding & application</option>
                <option value="hard">Hard — Analysis & edge cases</option>
              </select>

              <button type="submit" className="primary-btn" disabled={busy || !materials.length}>
                {busy ? "Generating Quiz with Gemini..." : "Generate Quiz →"}
              </button>
            </form>

            {!materials.length && (
              <p className="muted-text small-copy">
                No study materials found. <Link to="/upload">Upload a note or PDF</Link> to generate a quiz.
              </p>
            )}
          </div>

          <div className="panel">
            <h2>Your Generated Quizzes</h2>
            {quizzes.length ? (
              <ul className="activity-list">
                {quizzes.map((quiz) => (
                  <li className="activity-item" key={quiz._id}>
                    <div>
                      <span className="tag purple">{quiz.difficulty || "medium"}</span>
                      <strong>{quiz.title}</strong>
                      <small>{quiz.questions?.length || 0} questions</small>
                    </div>
                    <Link to={`/quizzes/${quiz._id}`} className="primary-btn small">
                      Take Quiz
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty-state">
                <strong>No quizzes yet</strong>
                <p>Generate your first quiz on the left to start practicing.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
