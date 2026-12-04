import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { eventsApi } from '../../api/services'
import EventForm from '../../components/EventForm'
import { ErrorAlert, Loading, PageHeader } from '../../components/Feedback'

/** One page for both "new event" (/admin/events/new) and "edit event" (/admin/events/:id/edit). */
export default function EventFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(isEdit)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!isEdit) return
    setLoading(true)
    setError('')
    try {
      setEvent(await eventsApi.get(id))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [id, isEdit])

  useEffect(() => {
    load()
  }, [load])

  async function handleSubmit(payload) {
    if (isEdit) await eventsApi.update(id, payload)
    else await eventsApi.create(payload)
    navigate('/admin/events')
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={isEdit ? 'Edit event' : 'Create event'}
        subtitle={isEdit && event ? `${event.registered_count} student(s) registered so far.` : undefined}
      />
      {loading ? (
        <Loading text="Loading event…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={load} />
      ) : (
        <EventForm
          initial={event}
          submitLabel={isEdit ? 'Save changes' : 'Create event'}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/admin/events')}
        />
      )}
    </div>
  )
}
