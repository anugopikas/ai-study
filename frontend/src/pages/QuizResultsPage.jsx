import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function QuizResultsPage() {
  const { attemptId } = useParams();
  const location = useLocation();
  const [result, setResult] = useState(location.state?.result || null);
  const [loading, setLoading] = useState(!location.state?.result && Boolean(attemptId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (result || !attemptId) return;
    let active = true;
    async function loadAttempt() {
      try {
        setLoading(true);
        const data = await apiRequest(`/quizzes/attempts/${attemptId}`);
        if (active) setResult(data);
      } catch (err) {
        if (active) setError(err.message || "Could not load quiz results.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAttempt();
    return () => {
      active = false;
    };
  }, [attemptId, result]);

  if (loading) {
    return (
      <div className="page center-state">
        <div className="loader-card">Loading quiz results...</div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="page">
        <div className="alert error">{error || "Quiz result not found."}</div>
        <Link to="/progress" className="secondary-btn">Go to Learning Progress</Link>
      </div>
    );
  }

  const badgeText =
    result.percentage >= 80
      ? "Excellent Mastery"
      : result.percentage >= 60
      ? "Good Progress"
      : "Keep Reviewing";

  return (
    <div className="page narrow-page">
      <div className="panel result-hero">
        <div>
          <p className="eyebrow">QUIZ RESULTS</p>
          <h1>{result.quizTitle || "Quiz Completed"}</h1>
          <span className={`tag ${result.percentage >= 60 ? "mint" : "peach"}`}>{badgeText}</span>
        </div>
        <div className="score-circle">
          <strong>{result.percentage}%</strong>
          <span>
            {result.score} / {result.total}
          </span>
        </div>
      </div>

      <div className="header-actions result-actions">
        <Link to="/quizzes/generate" className="primary-btn">Generate Another Quiz</Link>
        <Link to="/progress" className="secondary-btn">View All Attempts</Link>
      </div>

      <section className="review-list">
        {(result.results || []).map((item, idx) => (
          <article
            key={idx}
            className={`panel review-card ${item.isCorrect ? "correct" : "incorrect"}`}
          >
            <div className="review-head">
              <strong>
                Q{idx + 1}. {item.question}
              </strong>
              <span className={`tag ${item.isCorrect ? "mint" : "danger"}`}>
                {item.isCorrect ? "Correct" : "Incorrect"}
              </span>
            </div>

            <ul className="review-options">
              {item.options.map((opt, optIdx) => {
                const isSelected = optIdx === item.selectedIndex;
                const isCorrect = optIdx === item.correctIndex;
                return (
                  <li
                    key={optIdx}
                    className={`review-option ${isCorrect ? "is-correct" : ""} ${
                      isSelected && !isCorrect ? "is-wrong" : ""
                    }`}
                  >
                    <span>{opt}</span>
                    {isCorrect && <small>Correct Answer</small>}
                    {isSelected && !isCorrect && <small>Your Choice</small>}
                  </li>
                );
              })}
            </ul>

            {item.explanation && (
              <p className="explanation-box">
                <strong>Explanation:</strong> {item.explanation}
              </p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
