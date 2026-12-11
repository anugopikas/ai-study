import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: "▤",
    tone: "purple",
    title: "Organize Study Notes",
    description: "Upload PDFs, text documents, or type structured study notes into your personal subject library.",
  },
  {
    icon: "✦",
    tone: "mint",
    title: "RAG-Powered AI Chat",
    description: "Ask questions and get answers grounded strictly in your uploaded documents with source citations.",
  },
  {
    icon: "✎",
    tone: "peach",
    title: "Smart Quiz Generator",
    description: "Generate tailored multiple-choice quizzes by document, question count, and difficulty level.",
  },
  {
    icon: "★",
    tone: "blue",
    title: "Track Academic Progress",
    description: "Monitor quiz attempts, review explanations, and watch your mastery grow over time.",
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="page landing-page">
      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">AI-POWERED LEARNING PLATFORM</p>
          <h1>
            Learn smarter,
            <br />
            <span>one note at a time.</span>
          </h1>
          <p className="hero-copy">
            Upload your lecture notes or PDFs, chat with an AI grounded in your own materials,
            generate custom quizzes, and track your academic progress in one focused workspace.
          </p>
          <div className="hero-actions">
            {isAuthenticated ? (
              <Link to="/dashboard" className="primary-btn">
                Open My Dashboard →
              </Link>
            ) : (
              <>
                <Link to="/register" className="primary-btn">
                  Create Free Account →
                </Link>
                <Link to="/login" className="secondary-btn">
                  Student Login
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-badge-card">
            <span className="badge-pill">RAG Grounded</span>
            <strong>“What is normalization in DBMS?”</strong>
            <p>
              Normalization organizes relational tables to reduce redundancy and improve data integrity...
            </p>
            <small>Source: DBMS Notes • Page 2</small>
          </div>
        </div>
      </section>

      <section className="feature-grid-section">
        <div className="section-head center">
          <p className="eyebrow">EVERYTHING YOU NEED TO STUDY</p>
          <h2>Built for focused, source-grounded learning</h2>
        </div>
        <div className="feature-cards">
          {FEATURES.map((item) => (
            <article className="panel feature-card" key={item.title}>
              <span className={`stat-icon ${item.tone}`}>{item.icon}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel cta-banner">
        <div>
          <p className="eyebrow">READY TO BEGIN?</p>
          <h2>Start organizing your study materials today</h2>
          <p className="muted-text">
            Keep your notes private, test yourself with AI quizzes, and review detailed explanations.
          </p>
        </div>
        <Link to={isAuthenticated ? "/upload" : "/register"} className="primary-btn">
          {isAuthenticated ? "Upload Study Material →" : "Register Now →"}
        </Link>
      </section>
    </div>
  );
}
