import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function TakeQuizPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadQuiz() {
      try {
        setLoading(true);
        const data = await apiRequest(`/quizzes/${id}`);
        const loaded = data.quiz || data;
        if (active) {
          setQuiz(loaded);
          setAnswers(Array(loaded.questions?.length || 0).fill(null));
        }
      } catch (err) {
        if (active) setError(err.message || "Could not load quiz.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadQuiz();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (answers.some((item) => item === null)) {
      return setError("Please select an answer for every question before submitting.");
    }

    setError("");
    setSubmitting(true);
    try {
      const result = await apiRequest("/quizzes/submit", {
        method: "POST",
        body: JSON.stringify({ quizId: quiz._id, answers }),
      });
      navigate(`/results/${result.attemptId}`, { state: { result } });
    } catch (err) {
      setError(err.message || "Failed to submit quiz.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="page center-state">
        <div className="loader-card">Loading quiz questions...</div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="page">
        <div className="alert error">{error || "Quiz not found."}</div>
        <Link to="/quizzes/generate" className="secondary-btn">Back to Quiz Generator</Link>
      </div>
    );
  }

  const answeredCount = answers.filter((a) => a !== null).length;

  return (
    <div className="page narrow-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">ACTIVE QUIZ • {(quiz.difficulty || "medium").toUpperCase()}</p>
          <h1>{quiz.title}</h1>
          <p className="muted-text">
            Answered {answeredCount} of {quiz.questions.length} questions
          </p>
        </div>
        <Link to="/quizzes/generate" className="secondary-btn">All Quizzes</Link>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}

      <form onSubmit={handleSubmit} className="quiz-form">
        {quiz.questions.map((item, qIdx) => (
          <fieldset className="panel question-card" key={qIdx}>
            <legend>
              <span className="q-num">Q{qIdx + 1}.</span> {item.question}
            </legend>
            <div className="options-stack">
              {item.options.map((option, optIdx) => (
                <label
                  key={optIdx}
                  className={`option-row ${answers[qIdx] === optIdx ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name={`question-${qIdx}`}
                    checked={answers[qIdx] === optIdx}
                    onChange={() =>
                      setAnswers((prev) => prev.map((val, i) => (i === qIdx ? optIdx : val)))
                    }
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <button type="submit" className="primary-btn full-width" disabled={submitting}>
          {submitting ? "Grading Quiz..." : "Submit Quiz Answers →"}
        </button>
      </form>
    </div>
  );
}
