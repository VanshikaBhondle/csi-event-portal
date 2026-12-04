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
const GUEST_LINKS = [
  { to: '/login', label: 'Log in' },
  { to: '/register', label: 'Sign up' },
]

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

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
          <span className="rounded-md bg-indigo-600 px-2 py-1 text-xs tracking-wide text-white">CSI</span>
          Events Portal
        </Link>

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

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
          {user && <UserBadge user={user} onLogout={handleLogout} />}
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
