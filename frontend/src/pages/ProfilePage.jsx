import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="page narrow-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">ACCOUNT SETTINGS</p>
          <h1>Student Profile</h1>
          <p className="muted-text">Manage your account details and session.</p>
        </div>
      </div>

      <div className="panel profile-card">
        <div className="profile-header">
          <div className="profile-avatar large">
            {user?.name ? user.name.trim()[0].toUpperCase() : "S"}
          </div>
          <div>
            <h2>{user?.name || "Student"}</h2>
            <p className="muted-text">{user?.email}</p>
          </div>
        </div>

        <dl className="profile-details">
          <div>
            <dt>Role</dt>
            <dd>Student</dd>
          </div>
          <div>
            <dt>Member Since</dt>
            <dd>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "Active"}</dd>
          </div>
          <div>
            <dt>Data Isolation</dt>
            <dd>Private per-user study materials & vector namespace</dd>
          </div>
        </dl>

        <div className="profile-actions">
          <button type="button" className="danger-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
