// Small helpers shared by several pages.

export function homePathFor(user) {
  if (!user) return '/login'
  return user.role === 'admin' ? '/admin/dashboard' : '/events'
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

export function isPast(iso) {
  return new Date(iso).getTime() <= Date.now()
}

/** API gives UTC ("...Z"); <input type="datetime-local"> needs local "YYYY-MM-DDTHH:mm". */
export function toLocalInputValue(iso) {
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Local input value -> UTC ISO string for the API. */
export function fromLocalInputValue(value) {
  return new Date(value).toISOString()
}
