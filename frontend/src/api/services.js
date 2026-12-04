import api from './client'

// Each function returns the response body, so pages never touch Axios directly.
const data = (promise) => promise.then((res) => res.data)

export const authApi = {
  login: (email, password) => data(api.post('/auth/login', { email, password })),
  register: (payload) => data(api.post('/auth/register', payload)),
  me: () => data(api.get('/auth/me')),
}

export const eventsApi = {
  list: ({ page = 1, size = 9, upcoming = true } = {}) =>
    data(api.get('/events', { params: { page, size, upcoming } })),
  get: (id) => data(api.get(`/events/${id}`)),
  create: (payload) => data(api.post('/events', payload)),
  update: (id, payload) => data(api.patch(`/events/${id}`, payload)),
  remove: (id) => api.delete(`/events/${id}`),
}

export const registrationsApi = {
  register: (eventId) => data(api.post(`/events/${eventId}/registrations`)),
  cancel: (registrationId) => api.delete(`/registrations/${registrationId}`),
  mine: () => data(api.get('/registrations/me')),
}

export const adminApi = {
  registrants: (eventId) => data(api.get(`/events/${eventId}/registrations`)),
  setAttendance: (registrationId, attended) =>
    data(api.patch(`/registrations/${registrationId}/attendance`, { attended })),
  stats: () => data(api.get('/admin/stats')),

  // The CSV route needs the JWT header, so we fetch it as a blob instead of using a plain <a href>.
  async exportCsv(eventId) {
    const res = await api.get(`/events/${eventId}/registrations/export`, { responseType: 'blob' })
    const match = /filename="?([^"]+)"?/.exec(res.headers['content-disposition'] || '')
    const url = URL.createObjectURL(res.data)
    const link = document.createElement('a')
    link.href = url
    link.download = match ? match[1] : `event-${eventId}-registrants.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  },
}
