import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, FlaskConical, LayoutDashboard, LogOut, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => location.pathname === path;

  const linkClass = (path) =>
    `inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive(path)
        ? 'bg-brand-50 text-brand-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-screen-2xl items-center justify-between gap-3 px-3 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white shadow-sm">
              TF
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900">TaskFlow</span>
              <span className="block text-[11px] font-medium text-slate-500">Adaptive UI Research</span>
            </div>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {user && (
              <Link to="/" className={linkClass('/')}>
                <LayoutDashboard className="h-4 w-4" />
                Workspace
              </Link>
            )}
            <Link to="/experiment" className={linkClass('/experiment')}>
              <FlaskConical className="h-4 w-4" />
              Experiment Mode
            </Link>
            {user && (
              <Link to="/profile" className={linkClass('/profile')}>
                <User className="h-4 w-4" />
                Profile
              </Link>
            )}
            {user?.role === 'researcher' && (
              <Link to="/researcher" className={linkClass('/researcher')}>
                <BarChart3 className="h-4 w-4" />
                Researcher Dashboard
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <div className="text-sm font-semibold text-slate-800">{user.name}</div>
                <div className="text-xs capitalize text-slate-500">{user.role}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile navigation */}
      <nav aria-label="Mobile navigation" className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
        {user && (
          <Link to="/" className={linkClass('/')}>
            Workspace
          </Link>
        )}
        <Link to="/experiment" className={linkClass('/experiment')}>
          Experiment
        </Link>
        {user && (
          <Link to="/profile" className={linkClass('/profile')}>
            Profile
          </Link>
        )}
        {user?.role === 'researcher' && (
          <Link to="/researcher" className={linkClass('/researcher')}>
            Researcher
          </Link>
        )}
      </nav>
    </header>
  );
}
