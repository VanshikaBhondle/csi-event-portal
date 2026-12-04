import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../api/client'
import { eventsApi, registrationsApi } from '../api/services'
import EventCard from '../components/EventCard'
import { EmptyState, ErrorAlert, Loading, PageHeader, SuccessAlert } from '../components/Feedback'
import Pagination from '../components/Pagination'

export default function EventsPage() {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [myRegs, setMyRegs] = useState({}) // eventId -> registrationId
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)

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
            {data.items.map((event) => {
              const registered = Boolean(myRegs[event.id])
              const busy = busyId === event.id
              return (
                <EventCard key={event.id} event={event}>
                  {registered ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-emerald-600">✓ You're registered</span>
                      <button type="button" className="btn-danger" disabled={busy} onClick={() => handleCancel(event)}>
                        {busy ? 'Cancelling…' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary w-full"
                      disabled={busy || event.seats_left === 0}
                      onClick={() => handleRegister(event)}
                    >
                      {event.seats_left === 0 ? 'Event full' : busy ? 'Registering…' : 'Register'}
                    </button>
                  )}
                </EventCard>
              )
            })}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  )
}
