import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate("/login");
  }

  const initial = user?.name ? user.name.trim()[0].toUpperCase() : "S";

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" to={isAuthenticated ? "/dashboard" : "/"} onClick={() => setMenuOpen(false)}>
          <span className="brand-icon" aria-hidden="true">✦</span>
          <span>
            StudyMate<span className="brand-ai"> AI</span>
          </span>
        </Link>

        <button
          type="button"
          className="menu-toggle"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        <nav className={`nav-links ${menuOpen ? "open" : ""}`} aria-label="Main navigation">
          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</NavLink>
              <NavLink to="/materials" onClick={() => setMenuOpen(false)}>Materials</NavLink>
              <NavLink to="/upload" onClick={() => setMenuOpen(false)}>Upload</NavLink>
              <NavLink to="/chat" onClick={() => setMenuOpen(false)}>AI Chat</NavLink>
              <NavLink to="/quizzes/generate" onClick={() => setMenuOpen(false)}>Quiz</NavLink>
              <NavLink to="/progress" onClick={() => setMenuOpen(false)}>Progress</NavLink>
              <div className="nav-user">
                <NavLink to="/profile" className="profile-chip" onClick={() => setMenuOpen(false)} title="Profile">
                  <span className="profile-avatar">{initial}</span>
                  <span>{user?.name?.split(" ")[0] || "Profile"}</span>
                </NavLink>
                <button type="button" className="ghost-btn small" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </>
          ) : (
            <>
              <NavLink to="/" end onClick={() => setMenuOpen(false)}>Home</NavLink>
              <NavLink to="/login" onClick={() => setMenuOpen(false)}>Login</NavLink>
              <Link to="/register" className="primary-btn small" onClick={() => setMenuOpen(false)}>
                Get Started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
