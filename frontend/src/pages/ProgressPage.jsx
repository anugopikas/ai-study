import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function ProgressPage() {
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      try {
        setLoading(true);
        const data = await apiRequest("/quizzes/history");
        if (active) setAttempts(data.attempts || data);
      } catch (err) {
        if (active) setError(err.message || "Failed to load learning progress.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHistory();
    return () => {
      active = false;
    };
  }, []);

  const totalAttempts = attempts.length;
  const percentages = attempts.map((a) =>
    typeof a.percentage === "number" ? a.percentage : Math.round((a.score / (a.total || 1)) * 100)
  );
  const averageScore = totalAttempts
    ? Math.round(percentages.reduce((sum, p) => sum + p, 0) / totalAttempts)
    : 0;
  const bestScore = totalAttempts ? Math.max(...percentages) : 0;

  if (loading) {
    return (
      <div className="page center-state">
        <div className="loader-card">Loading learning progress...</div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">ACADEMIC ANALYTICS</p>
          <h1>Learning Progress</h1>
          <p className="muted-text">Review previous quiz attempts, accuracy trends, and explanations.</p>
        </div>
        <Link to="/quizzes/generate" className="primary-btn">Take a New Quiz →</Link>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}

      <section className="stats-row">
        <div className="stat-card">
          <span className="stat-icon purple">✎</span>
          <div>
            <strong>{totalAttempts}</strong>
            <small>Completed Attempts</small>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon mint">★</span>
          <div>
            <strong>{averageScore}%</strong>
            <small>Average Score</small>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon peach">✦</span>
          <div>
            <strong>{bestScore}%</strong>
            <small>Best Score</small>
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>Recent Performance Bars</h2>
        {attempts.length ? (
          <div className="bar-chart">
            {attempts.slice(0, 8).reverse().map((item, idx) => {
              const pct =
                typeof item.percentage === "number"
                  ? item.percentage
                  : Math.round((item.score / (item.total || 1)) * 100);
              return (
                <div className="bar-col" key={item._id || idx}>
                  <span className="bar-value">{pct}%</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ height: `${Math.max(8, pct)}%` }} />
                  </div>
                  <small className="bar-label">{item.quizId?.title || "Quiz"}</small>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="muted-text">Complete at least one quiz to visualize your score trend.</p>
        )}
      </section>

      <section className="panel">
        <h2>Quiz Attempt History</h2>
        {loading ? (
          <div className="loader-card">Loading attempt history...</div>
        ) : attempts.length ? (
          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Quiz</th>
                  <th>Difficulty</th>
                  <th>Score</th>
                  <th>Date</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((attempt) => {
                  const pct =
                    typeof attempt.percentage === "number"
                      ? attempt.percentage
                      : Math.round((attempt.score / (attempt.total || 1)) * 100);
                  return (
                    <tr key={attempt._id}>
                      <td>{attempt.quizId?.title || "Study Quiz"}</td>
                      <td>
                        <span className="tag purple">{attempt.quizId?.difficulty || "medium"}</span>
                      </td>
                      <td>
                        <strong>
                          {attempt.score}/{attempt.total}
                        </strong>{" "}
                        ({pct}%)
                      </td>
                      <td>{new Date(attempt.createdAt).toLocaleDateString()}</td>
                      <td>
                        <Link to={`/results/${attempt._id}`} className="text-link">
                          View Results →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <strong>No quiz attempts yet</strong>
            <p>Generate a quiz from your study materials to track your progress here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
