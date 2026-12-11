import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/dashboard/stats");
      setStats(data);
    } catch (err) {
      setError(err.message || "Could not load dashboard stats.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) {
    return (
      <div className="page center-state">
        <div className="loader-card">Loading dashboard insights...</div>
      </div>
    );
  }

  const progressPct = stats?.learningProgress?.completionPercentage ?? 0;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">STUDENT DASHBOARD</p>
          <h1>Welcome back, {user?.name || "Student"}</h1>
          <p className="muted-text">Here is an overview of your study materials, quizzes, and progress.</p>
        </div>
        <div className="header-actions">
          <Link to="/upload" className="secondary-btn">+ Upload Notes</Link>
          <Link to="/chat" className="primary-btn">Ask AI Chat →</Link>
        </div>
      </div>

      {error && (
        <div className="alert error" role="alert">
          <span>{error}</span>{" "}
          <button type="button" className="ghost-btn small" onClick={loadStats}>
            Retry
          </button>
        </div>
      )}

      <section className="stats-row four-col">
        <div className="stat-card">
          <span className="stat-icon purple">▤</span>
          <div>
            <strong>{stats?.totalMaterials ?? 0}</strong>
            <small>Study Materials</small>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon peach">✎</span>
          <div>
            <strong>{stats?.totalQuizzes ?? 0}</strong>
            <small>Total Quizzes</small>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon mint">★</span>
          <div>
            <strong>{stats?.averageScore ?? 0}%</strong>
            <small>Average Quiz Score</small>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon blue">✓</span>
          <div>
            <strong>{stats?.totalAttempts ?? 0}</strong>
            <small>Quiz Attempts</small>
          </div>
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="panel">
          <div className="section-head">
            <div>
              <p className="eyebrow">LEARNING PROGRESS</p>
              <h2>Study Mastery</h2>
            </div>
            <Link to="/progress" className="text-link">View details →</Link>
          </div>

          <div className="progress-summary">
            <div className="progress-labels">
              <span>Overall Readiness</span>
              <strong>{progressPct}%</strong>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.min(100, progressPct)}%` }} />
            </div>
            <p className="muted-text small-copy">
              {stats?.learningProgress?.summary ||
                "Upload study notes and complete quizzes to grow your mastery score."}
            </p>
          </div>

          <div className="quick-actions-grid">
            <Link to="/materials" className="quick-tile">
              <strong>Browse Materials</strong>
              <span>Manage notes & PDFs</span>
            </Link>
            <Link to="/quizzes/generate" className="quick-tile">
              <strong>Generate Quiz</strong>
              <span>Practice with AI MCQs</span>
            </Link>
            <Link to="/chat" className="quick-tile">
              <strong>AI Study Chat</strong>
              <span>Get cited answers</span>
            </Link>
          </div>
        </div>

        <div className="panel">
          <div className="section-head">
            <div>
              <p className="eyebrow">RECENT ACTIVITY</p>
              <h2>Latest Study Actions</h2>
            </div>
          </div>

          {stats?.recentActivity?.length ? (
            <ul className="activity-list">
              {stats.recentActivity.map((item, idx) => (
                <li className="activity-item" key={`${item.type}-${item.id || idx}`}>
                  <div>
                    <span className={`tag ${item.type === "quiz" ? "mint" : "purple"}`}>
                      {item.type === "quiz" ? "Quiz" : "Material"}
                    </span>
                    <strong>{item.title}</strong>
                    <small>{item.subtitle}</small>
                  </div>
                  <time>{new Date(item.createdAt).toLocaleDateString()}</time>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state">
              <strong>No recent study activity yet</strong>
              <p>Upload your first study material or take a quiz to see activity here.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
