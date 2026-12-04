import { formatDateTime } from '../utils'

/** Event summary with a seats bar. The action button area is passed in by the page. */
export default function EventCard({ event, children }) {
  const filledPct = Math.min(100, Math.round((event.registered_count / event.seat_limit) * 100))
  const full = event.seats_left === 0

  return (
    <article className="card flex flex-col p-5">
      <h2 className="text-lg font-semibold text-slate-900">{event.title}</h2>
      <dl className="mt-2 space-y-1 text-sm text-slate-600">
        <div className="flex gap-2">
          <dt className="sr-only">Date</dt>
          <dd>📅 {formatDateTime(event.event_date)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">Venue</dt>
          <dd>📍 {event.venue}</dd>
        </div>
      </dl>
      {event.description && (
        <p className="mt-3 line-clamp-3 text-sm text-slate-600" title={event.description}>
          {event.description}
        </p>
      )}

      <div className="mt-auto pt-4">
        <div className="mb-1 flex justify-between text-xs font-medium">
          <span className={full ? 'text-red-600' : 'text-slate-600'}>
            {full ? 'Full' : `${event.seats_left} of ${event.seat_limit} seats left`}
          </span>
          <span className="text-slate-400">{filledPct}% filled</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${full ? 'bg-red-500' : filledPct >= 80 ? 'bg-amber-500' : 'bg-indigo-500'}`}
            style={{ width: `${filledPct}%` }}
          />
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </article>
  )
}
