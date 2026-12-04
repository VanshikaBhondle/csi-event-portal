import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../utils'
import { Loading } from './Feedback'

/**
 * Wrap a page to require login, and optionally a role ("student" or "admin").
 * This is only for user experience: the API enforces the same rules on every request.
 */
export default function ProtectedRoute({ role, children }) {
  const { user, checking } = useAuth()
  const location = useLocation()

  if (checking && !user) return <Loading text="Checking your session…" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (role && user.role !== role) return <Navigate to={homePathFor(user)} replace />
  return children
}

/** Login/register pages: send already-logged-in users to their home page. */
export function GuestRoute({ children }) {
  const { user } = useAuth()
  return user ? <Navigate to={homePathFor(user)} replace /> : children
}
