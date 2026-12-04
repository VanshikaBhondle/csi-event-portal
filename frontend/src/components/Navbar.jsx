import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../utils'

const STUDENT_LINKS = [
  { to: '/events', label: 'Events' },
  { to: '/my-registrations', label: 'My registrations' },
]
const ADMIN_LINKS = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/events', label: 'Manage events' },
]
const THEME_KEY = 'csi_theme'

function savedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY)
    if (t === 'dark' || t === 'light') return t
  } catch {
    /* storage unavailable: fall back to the system setting */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

// Runs once when the app loads, before the first paint, so there is no light-mode flash.
applyTheme(savedTheme())

const GUEST_LINKS = [
  { to: '/login', label: 'Log in' },
  { to: '/register', label: 'Sign up' },
]

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState(savedTheme)

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    applyTheme(next)
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      /* ignore */
    }
  }

  const links = !user ? GUEST_LINKS : user.role === 'admin' ? ADMIN_LINKS : STUDENT_LINKS
  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium ${
      isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  const handleLogout = () => {
    setOpen(false)
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to={homePathFor(user)} className="flex items-center gap-2 font-bold text-slate-900">
          <span className="rounded-md bg-[#4f46e5] px-2 py-1 text-xs tracking-wide text-[#ffffff]">CSI</span>
          Events Portal
        </Link>

        <div className="flex items-center gap-1">
          <div className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
            {user && <UserBadge user={user} onLogout={handleLogout} />}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
            )}
          </button>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </nav>

      {open && (
        <div className="space-y-1 border-t border-slate-200 px-4 py-3 md:hidden">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkClass} onClick={() => setOpen(false)}>
              {l.label}
            </NavLink>
          ))}
          {user && <UserBadge user={user} onLogout={handleLogout} />}
        </div>
      )}
    </header>
  )
}

function UserBadge({ user, onLogout }) {
  return (
    <div className="flex items-center justify-between gap-3 pt-2 md:ml-3 md:border-l md:border-slate-200 md:pl-4 md:pt-0">
      <div className="text-sm leading-tight">
        <p className="font-medium text-slate-800">{user.name}</p>
        <p className="text-xs capitalize text-slate-500">{user.role}</p>
      </div>
      <button type="button" onClick={onLogout} className="btn-secondary px-3 py-1.5">
        Log out
      </button>
    </div>
  )
}
