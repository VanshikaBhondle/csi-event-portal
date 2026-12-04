import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { adminApi, eventsApi } from '../../api/services'
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../components/Feedback'
import { formatDateTime } from '../../utils'

export default function RegistrantsPage() {
  const { id } = useParams()
  const [event, setEvent] = useState(null)
  const [registrants, setRegistrants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [savingId, setSavingId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [ev, regs] = await Promise.all([eventsApi.get(id), adminApi.registrants(id)])
      setEvent(ev)
      setRegistrants(regs)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  // Optimistic update: flip the checkbox immediately, undo it if the API call fails.
  async function toggleAttendance(reg) {
    const next = !reg.attended
    setSavingId(reg.registration_id)
    setActionError('')
    setRegistrants((list) => list.map((r) => (r.registration_id === reg.registration_id ? { ...r, attended: next } : r)))
    try {
      await adminApi.setAttendance(reg.registration_id, next)
    } catch (err) {
      setRegistrants((list) =>
        list.map((r) => (r.registration_id === reg.registration_id ? { ...r, attended: !next } : r)),
      )
      setActionError(getErrorMessage(err))
    } finally {
      setSavingId(null)
    }
  }

  async function handleExport() {
    setExporting(true)
    setActionError('')
    try {
      await adminApi.exportCsv(id)
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not export the CSV file.'))
    } finally {
      setExporting(false)
    }
  }

  if (loading) return <Loading text="Loading registrants…" />
  if (error) return <ErrorAlert message={error} onRetry={load} />

  const attendedCount = registrants.filter((r) => r.attended).length

  return (
    <div>
      <Link to="/admin/events" className="mb-3 inline-block text-sm text-indigo-600 hover:underline">
        ← Back to events
      </Link>
      <PageHeader
        title={event.title}
        subtitle={`${formatDateTime(event.event_date)} · ${event.venue}`}
        actions={
          <button type="button" className="btn-secondary" onClick={handleExport} disabled={exporting || !registrants.length}>
            {exporting ? 'Exporting…' : '⬇ Export CSV'}
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3 text-sm">
        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
          {registrants.length} / {event.seat_limit} registered
        </span>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{attendedCount} present</span>
      </div>
      <div className="mb-4">
        <ErrorAlert message={actionError} />
      </div>

      {registrants.length === 0 ? (
        <EmptyState title="No registrations yet" message="Students who register will appear here." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3 text-center">Present</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {registrants.map((r) => (
                <tr key={r.registration_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{r.name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.email}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(r.registered_at)}</td>
                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      className="h-5 w-5 cursor-pointer accent-emerald-600"
                      checked={r.attended}
                      disabled={savingId === r.registration_id}
                      onChange={() => toggleAttendance(r)}
                      aria-label={`Mark ${r.name} as ${r.attended ? 'absent' : 'present'}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
