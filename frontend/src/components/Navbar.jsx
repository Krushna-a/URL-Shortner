import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="border-b border-border bg-card">
      <div className="max-w-3xl mx-auto px-5 h-14 flex items-center justify-between">
        <Link to="/" className="text-sm font-semibold tracking-tight text-ink">
          snip.ly
        </Link>

        <nav className="flex items-center gap-5 text-sm">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="text-muted hover:text-ink transition-colors"
              >
                Dashboard
              </Link>
              <button
                onClick={logout}
                className="text-muted hover:text-ink transition-colors"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-muted hover:text-ink transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="bg-ink text-white text-xs font-medium px-3 py-1.5 rounded-md hover:bg-neutral-800 transition-colors"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
