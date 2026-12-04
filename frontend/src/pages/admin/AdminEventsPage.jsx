import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { eventsApi } from '../../api/services'
import { EmptyState, ErrorAlert, Loading, PageHeader, SuccessAlert } from '../../components/Feedback'
import Pagination from '../../components/Pagination'
import { formatDateTime, isPast } from '../../utils'

export default function AdminEventsPage() {
  const [page, setPage] = useState(1)
  const [upcomingOnly, setUpcomingOnly] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [deletingId, setDeletingId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await eventsApi.list({ page, size: 10, upcoming: upcomingOnly }))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, upcomingOnly])

  useEffect(() => {
    load()
  }, [load])

  async function handleDelete(event) {
    const warning = event.registered_count
      ? ` Its ${event.registered_count} registration(s) will also be deleted.`
      : ''
    if (!window.confirm(`Delete "${event.title}"?${warning} This cannot be undone.`)) return
    setDeletingId(event.id)
    setActionError('')
    try {
      await eventsApi.remove(event.id)
      setNotice(`"${event.title}" deleted.`)
      // If we removed the last item on this page, step back one page.
      if (data.items.length === 1 && page > 1) setPage(page - 1)
      else load()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Manage events"
        subtitle="Create, edit and delete events, and see who registered."
        actions={<Link to="/admin/events/new" className="btn-primary">+ New event</Link>}
      />

      <label className="mb-4 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          className="h-4 w-4 accent-indigo-600"
          checked={upcomingOnly}
          onChange={(e) => {
            setUpcomingOnly(e.target.checked)
            setPage(1)
          }}
        />
        Show upcoming events only
      </label>

      <div className="mb-4 space-y-3">
        <SuccessAlert message={notice} onClose={() => setNotice('')} />
        <ErrorAlert message={actionError} />
      </div>

      {loading && !data ? (
        <Loading text="Loading events…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={load} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No events found"
          message={upcomingOnly ? 'There are no upcoming events.' : 'Create your first event to get started.'}
          action={<Link to="/admin/events/new" className="btn-primary">Create event</Link>}
        />
      ) : (
        <>
          <ul className={`space-y-3 ${loading ? 'opacity-60' : ''}`}>
            {data.items.map((event) => (
              <li key={event.id} className="card flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-slate-900">{event.title}</p>
                    {isPast(event.event_date) && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Past</span>
                    )}
                    {event.seats_left === 0 && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-600">Full</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600">
                    {formatDateTime(event.event_date)} · {event.venue}
                  </p>
                  <p className="text-sm text-slate-500">
                    {event.registered_count} / {event.seat_limit} registered
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/admin/events/${event.id}/registrants`} className="btn-secondary">Registrants</Link>
                  <Link to={`/admin/events/${event.id}/edit`} className="btn-secondary">Edit</Link>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={deletingId === event.id}
                    onClick={() => handleDelete(event)}
                  >
                    {deletingId === event.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  )
}
