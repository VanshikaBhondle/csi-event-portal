import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../api/client'
import { eventsApi, registrationsApi } from '../api/services'
import EventCard from '../components/EventCard'
import { EmptyState, ErrorAlert, Loading, PageHeader, SuccessAlert } from '../components/Feedback'
import Pagination from '../components/Pagination'
import { formatDateTime } from '../utils'

export default function EventsPage() {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [myRegs, setMyRegs] = useState({}) // eventId -> registrationId
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [detailsId, setDetailsId] = useState(null) // event shown in the details pop-up

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [events, mine] = await Promise.all([eventsApi.list({ page }), registrationsApi.mine()])
      setData(events)
      setMyRegs(Object.fromEntries(mine.map((r) => [r.event.id, r.id])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    load()
  }, [load])

  // Replace one event in the list with fresh data (seat counts) after register/cancel.
  async function refreshEvent(eventId) {
    const fresh = await eventsApi.get(eventId)
    setData((d) => ({ ...d, items: d.items.map((e) => (e.id === eventId ? fresh : e)) }))
  }

  async function handleRegister(event) {
    setBusyId(event.id)
    setActionError('')
    setNotice('')
    try {
      const reg = await registrationsApi.register(event.id)
      setMyRegs((m) => ({ ...m, [event.id]: reg.id }))
      setNotice(`You're registered for "${event.title}".`)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      await refreshEvent(event.id).catch(() => {})
      setBusyId(null)
    }
  }

  async function handleCancel(event) {
    if (!window.confirm(`Cancel your registration for "${event.title}"?`)) return
    setBusyId(event.id)
    setActionError('')
    setNotice('')
    try {
      await registrationsApi.cancel(myRegs[event.id])
      setMyRegs(({ [event.id]: _removed, ...rest }) => rest)
      setNotice(`Registration for "${event.title}" cancelled.`)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      await refreshEvent(event.id).catch(() => {})
      setBusyId(null)
    }
  }

  const closeDetails = useCallback(() => setDetailsId(null), [])

  // The pop-up reads the event from the list, so seat counts stay live after register/cancel.
  const detailsEvent = data?.items.find((e) => e.id === detailsId)

  const actionButton = (event, extraClass = '', longLabels = false) => {
    const busy = busyId === event.id
    if (myRegs[event.id]) {
      return (
        <button type="button" className={`btn-danger ${extraClass}`} disabled={busy} onClick={() => handleCancel(event)}>
          {busy ? 'Cancelling…' : longLabels ? 'Cancel registration' : 'Cancel'}
        </button>
      )
    }
    return (
      <button
        type="button"
        className={`btn-primary ${extraClass}`}
        disabled={busy || event.seats_left === 0}
        onClick={() => handleRegister(event)}
      >
        {event.seats_left === 0 ? 'Event full' : busy ? 'Registering…' : 'Register'}
      </button>
    )
  }

  return (
    <div>
      <PageHeader title="Upcoming events" subtitle="Grab a seat before they fill up." />
      <div className="mb-4 space-y-3">
        <SuccessAlert message={notice} onClose={() => setNotice('')} />
        <ErrorAlert message={actionError} />
      </div>

      {loading && !data ? (
        <Loading text="Loading events…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={load} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No upcoming events yet" message="Check back soon — the CSI team posts new events regularly." />
      ) : (
        <>
          <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
            {data.items.map((event) => (
              <EventCard key={event.id} event={event}>
                {myRegs[event.id] && (
                  <p className="mb-2 text-sm font-medium text-emerald-600">✓ You're registered</p>
                )}
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary flex-1" onClick={() => setDetailsId(event.id)}>
                    Details
                  </button>
                  {actionButton(event, 'flex-1')}
                </div>
              </EventCard>
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}

      {detailsEvent && (
        <EventDetailsModal
          event={detailsEvent}
          registered={Boolean(myRegs[detailsEvent.id])}
          action={actionButton(detailsEvent, 'w-full sm:w-auto', true)}
          onClose={closeDetails}
        />
      )}
    </div>
  )
}

/** Pop-up with the full description, a live countdown and a seats meter. Esc or backdrop click closes it. */
function EventDetailsModal({ event, registered, action, onClose }) {
  const closeRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden' // stop the page behind from scrolling
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = oldOverflow
    }
  }, [onClose])

  const filledPct = Math.min(100, Math.round((event.registered_count / event.seat_limit) * 100))
  const full = event.seats_left === 0

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-details-title"
        className="card animate-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-b-none p-6 sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="event-details-title" className="text-xl font-bold text-slate-900">{event.title}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="-m-1 rounded-lg p-1 text-2xl leading-none text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <p className="mt-1 text-sm text-slate-600">📅 {formatDateTime(event.event_date)}</p>
        <p className="text-sm text-slate-600">📍 {event.venue}</p>

        <Countdown to={event.event_date} />

        <div className="mt-5">
          <div className="mb-1 flex justify-between text-sm">
            <span className={`font-medium ${full ? 'text-red-600' : 'text-slate-700'}`}>
              {full ? 'No seats left' : `${event.seats_left} seats left`}
            </span>
            <span className="text-slate-500">
              {event.registered_count} / {event.seat_limit} registered
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                full ? 'bg-red-500' : filledPct >= 80 ? 'bg-amber-500' : 'bg-indigo-500'
              }`}
              style={{ width: `${filledPct}%` }}
            />
          </div>
        </div>

        <div className="mt-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">About this event</h3>
          <p className="whitespace-pre-line text-sm text-slate-600">
            {event.description || 'No description provided.'}
          </p>
        </div>

        <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className={`text-sm font-medium ${registered ? 'text-emerald-600' : 'text-slate-500'}`}>
            {registered ? "✓ You're registered" : 'Not registered yet'}
          </span>
          {action}
        </div>
      </div>
    </div>
  )
}

/** Live countdown that ticks every second until the event starts. */
function Countdown({ to }) {
  const target = new Date(to).getTime()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const diff = target - now
  if (diff <= 0) {
    return <p className="mt-4 rounded-lg bg-slate-100 px-4 py-3 text-center text-sm font-medium text-slate-700">This event has started.</p>
  }

  const units = [
    ['Days', Math.floor(diff / 86400000)],
    ['Hours', Math.floor(diff / 3600000) % 24],
    ['Mins', Math.floor(diff / 60000) % 60],
    ['Secs', Math.floor(diff / 1000) % 60],
  ]
  return (
    <div className="mt-4" aria-live="off">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Starts in</p>
      <div className="grid grid-cols-4 gap-2">
        {units.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-slate-100 py-2 text-center">
            <p className="text-2xl font-bold tabular-nums text-slate-900">{String(value).padStart(2, '0')}</p>
            <p className="text-xs text-slate-500">{label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
