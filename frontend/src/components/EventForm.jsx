import { useState } from 'react'
import { getErrorMessage } from '../api/client'
import { fromLocalInputValue, toLocalInputValue } from '../utils'
import { ErrorAlert } from './Feedback'

const EMPTY = { title: '', description: '', venue: '', event_date: '', seat_limit: 50 }

/** Create/edit form. Client checks mirror the API rules so users see errors before submitting. */
export default function EventForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(() =>
    initial ? { ...initial, event_date: toLocalInputValue(initial.event_date) } : EMPTY,
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  function validate() {
    if (form.title.trim().length < 3) return 'Title must be at least 3 characters.'
    if (form.venue.trim().length < 2) return 'Venue must be at least 2 characters.'
    if (!form.event_date) return 'Please choose a date and time.'
    const dateChanged = !initial || form.event_date !== toLocalInputValue(initial.event_date)
    if (dateChanged && new Date(form.event_date) <= new Date()) return 'Event date must be in the future.'
    const seats = Number(form.seat_limit)
    if (!Number.isInteger(seats) || seats < 1) return 'Seat limit must be a whole number of at least 1.'
    return ''
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const problem = validate()
    if (problem) return setError(problem)
    setError('')
    setSaving(true)
    try {
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim(),
        venue: form.venue.trim(),
        event_date: fromLocalInputValue(form.event_date),
        seat_limit: Number(form.seat_limit),
      })
    } catch (err) {
      setError(getErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-5 p-6" noValidate>
      <ErrorAlert message={error} />
      <div>
        <label className="label" htmlFor="title">Title</label>
        <input id="title" className="input" value={form.title} onChange={update('title')} maxLength={200} required />
      </div>
      <div>
        <label className="label" htmlFor="description">Description</label>
        <textarea
          id="description"
          className="input min-h-28"
          value={form.description}
          onChange={update('description')}
          maxLength={2000}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="venue">Venue</label>
          <input id="venue" className="input" value={form.venue} onChange={update('venue')} maxLength={200} required />
        </div>
        <div>
          <label className="label" htmlFor="seat_limit">Seat limit</label>
          <input
            id="seat_limit"
            type="number"
            min="1"
            className="input"
            value={form.seat_limit}
            onChange={update('seat_limit')}
            required
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="event_date">Date &amp; time</label>
        <input
          id="event_date"
          type="datetime-local"
          className="input"
          value={form.event_date}
          onChange={update('event_date')}
          required
        />
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
