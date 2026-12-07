import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">CE</span>
            <span>ColdEmailer</span>
          </NavLink>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              Resume Parser
            </NavLink>
            <NavLink
              to="/people"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              Matched People
            </NavLink>
            <NavLink
              to="/mail"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              Mail Outreach
            </NavLink>
            {user?.role === "ADMIN" && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                Admin Panel
              </NavLink>
            )}
          </nav>

          <div className="nav-user">
            {user && (
              <span className="user-pill">
                <span>{user.email}</span>
                <span className="role-badge">{user.role}</span>
              </span>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        <Outlet />
      </main>
    </div>
  );
}
