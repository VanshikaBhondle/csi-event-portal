import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { registrationsApi } from '../api/services'
import { EmptyState, ErrorAlert, Loading, PageHeader, SuccessAlert } from '../components/Feedback'
import { formatDateTime, isPast } from '../utils'

export default function MyRegistrationsPage() {
  const [regs, setRegs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRegs(await registrationsApi.mine())
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleCancel(reg) {
    if (!window.confirm(`Cancel your registration for "${reg.event.title}"?`)) return
    setBusyId(reg.id)
    setActionError('')
    try {
      await registrationsApi.cancel(reg.id)
      setRegs((list) => list.filter((r) => r.id !== reg.id))
      setNotice(`Registration for "${reg.event.title}" cancelled.`)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const upcoming = regs.filter((r) => !isPast(r.event.event_date))
  const past = regs.filter((r) => isPast(r.event.event_date)).reverse()

  return (
    <div>
      <PageHeader title="My registrations" subtitle="Events you've signed up for." />
      <div className="mb-4 space-y-3">
        <SuccessAlert message={notice} onClose={() => setNotice('')} />
        <ErrorAlert message={actionError} />
      </div>

      {loading ? (
        <Loading text="Loading your registrations…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={load} />
      ) : regs.length === 0 ? (
        <EmptyState
          title="You haven't registered for any events"
          message="Browse upcoming events and reserve your seat."
          action={<Link to="/events" className="btn-primary">Browse events</Link>}
        />
      ) : (
        <div className="space-y-8">
          <Section title="Upcoming" empty="No upcoming registrations.">
            {upcoming.map((r) => (
              <Row key={r.id} reg={r}>
                <button type="button" className="btn-danger" disabled={busyId === r.id} onClick={() => handleCancel(r)}>
                  {busyId === r.id ? 'Cancelling…' : 'Cancel'}
                </button>
              </Row>
            ))}
          </Section>
          <Section title="Past" empty="No past events yet.">
            {past.map((r) => (
              <Row key={r.id} reg={r}>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                  r.attended ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {r.attended ? 'Attended' : 'Not marked present'}
                </span>
              </Row>
            ))}
          </Section>
        </div>
      )}
    </div>
  )
}

function Section({ title, empty, children }) {
  const hasItems = Array.isArray(children) ? children.length > 0 : Boolean(children)
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      {hasItems ? <ul className="space-y-3">{children}</ul> : <p className="text-sm text-slate-500">{empty}</p>}
    </section>
  )
}

function Row({ reg, children }) {
  return (
    <li className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold text-slate-900">{reg.event.title}</p>
        <p className="text-sm text-slate-600">
          {formatDateTime(reg.event.event_date)} · {reg.event.venue}
        </p>
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  )
}
