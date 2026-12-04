import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getErrorMessage } from '../../api/client'
import { adminApi } from '../../api/services'
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../components/Feedback'
import { formatDateTime } from '../../utils'

// Colour-blind-safe pair (blue / orange); text never uses the series colours.
const COLORS = { registrations: '#257de0', attended: '#f47230' }

export default function DashboardPage() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setStats(await adminApi.stats())
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <Loading text="Loading dashboard…" />
  if (error) return <ErrorAlert message={error} onRetry={load} />

  const chartData = stats.events.map((e) => ({
    name: e.title.length > 18 ? `${e.title.slice(0, 17)}…` : e.title,
    fullTitle: e.title,
    registrations: e.registrations,
    attended: e.attended,
    rate: e.attendance_rate,
  }))

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Registrations and attendance across all events."
        actions={<Link to="/admin/events/new" className="btn-primary">+ New event</Link>}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Events" value={stats.total_events} />
        <StatTile label="Registrations" value={stats.total_registrations} />
        <StatTile label="Attended" value={stats.total_attended} />
        <StatTile label="Attendance rate" value={`${stats.overall_attendance_rate}%`} />
      </div>

      {stats.events.length === 0 ? (
        <EmptyState
          title="No events yet"
          message="Create your first event to start seeing registration numbers here."
          action={<Link to="/admin/events/new" className="btn-primary">Create event</Link>}
        />
      ) : (
        <>
          <section className="card p-4 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Registrations vs attendance per event</h2>
            <p className="mb-4 text-sm text-slate-500">Hover a bar for the attendance rate.</p>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 8 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#cbd5e1' }}
                    interval={0} angle={chartData.length > 5 ? -30 : 0} textAnchor={chartData.length > 5 ? 'end' : 'middle'}
                    height={chartData.length > 5 ? 70 : 30} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f1f5f9' }} />
                  <Legend wrapperStyle={{ fontSize: 13, color: '#334155' }} iconType="square" />
                  <Bar dataKey="registrations" name="Registered" fill={COLORS.registrations} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="attended" name="Attended" fill={COLORS.attended} radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Same numbers as a table: readable on small screens and for screen readers. */}
          <section className="card mt-6 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Registered</th>
                  <th className="px-4 py-3 text-right">Attended</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.events.map((e) => (
                  <tr key={e.event_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      <Link to={`/admin/events/${e.event_id}/registrants`} className="hover:text-indigo-600 hover:underline">
                        {e.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDateTime(e.event_date)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{e.registrations} / {e.seat_limit}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{e.attended}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{e.attendance_rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  )
}

function StatTile({ label, value }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
    </div>
  )
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-md">
      <p className="mb-1 font-semibold text-slate-900">{row.fullTitle}</p>
      <p className="flex items-center gap-2 text-slate-700">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.registrations }} /> Registered: {row.registrations}
      </p>
      <p className="flex items-center gap-2 text-slate-700">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.attended }} /> Attended: {row.attended}
      </p>
      <p className="mt-1 text-slate-500">Attendance rate: {row.rate}%</p>
    </div>
  )
}
