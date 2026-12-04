import { Link, Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import ProtectedRoute, { GuestRoute } from './components/ProtectedRoute'
import { useAuth } from './context/AuthContext'
import AdminEventsPage from './pages/admin/AdminEventsPage'
import DashboardPage from './pages/admin/DashboardPage'
import EventFormPage from './pages/admin/EventFormPage'
import RegistrantsPage from './pages/admin/RegistrantsPage'
import EventsPage from './pages/EventsPage'
import LoginPage from './pages/LoginPage'
import MyRegistrationsPage from './pages/MyRegistrationsPage'
import RegisterPage from './pages/RegisterPage'
import { homePathFor } from './utils'

const student = (page) => <ProtectedRoute role="student">{page}</ProtectedRoute>
const admin = (page) => <ProtectedRoute role="admin">{page}</ProtectedRoute>

export default function App() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Routes>
          <Route path="/" element={<Navigate to={homePathFor(user)} replace />} />
          <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />

          <Route path="/events" element={student(<EventsPage />)} />
          <Route path="/my-registrations" element={student(<MyRegistrationsPage />)} />

          <Route path="/admin/dashboard" element={admin(<DashboardPage />)} />
          <Route path="/admin/events" element={admin(<AdminEventsPage />)} />
          <Route path="/admin/events/new" element={admin(<EventFormPage />)} />
          <Route path="/admin/events/:id/edit" element={admin(<EventFormPage />)} />
          <Route path="/admin/events/:id/registrants" element={admin(<RegistrantsPage />)} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}

function NotFound() {
  const { user } = useAuth()
  return (
    <div className="py-20 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <p className="mt-2 text-slate-600">This page doesn't exist.</p>
      <Link to={homePathFor(user)} className="btn-primary mt-6">Go home</Link>
    </div>
  )
}
