import { Code2, LogOut, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white/85 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <span className="rounded-lg bg-ink p-1.5 text-white">
            <Code2 className="size-5" aria-hidden="true" />
          </span>
          SnipAI
        </Link>
        {user ? (
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="hidden max-w-40 truncate text-sm text-neutral-600 sm:block">{user.username}</span>
            <Link to="/new" className="btn btn-dark">
              <Plus className="size-4" aria-hidden="true" /> New snippet
            </Link>
            <button type="button" className="icon-btn" onClick={logout} aria-label="Sign out" title="Sign out">
              <LogOut className="size-5" />
            </button>
          </div>
        ) : (
          <Link to="/login" className="text-sm font-medium hover:underline">Sign in</Link>
        )}
      </nav>
    </header>
  );
}
