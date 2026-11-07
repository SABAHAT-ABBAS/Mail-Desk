const API_BASE = import.meta.env.VITE_API_URL || '/api'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('maildesk_token')
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError('MailDesk API is unavailable. Check that the backend is running.', 0)
  }

  const contentType = response.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await response.json() : {}

  if (!response.ok) {
    throw new ApiError(data.error || 'Request failed.', response.status)
  }

  return data
}

export async function registerUser(credentials) {
  const result = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
  localStorage.setItem('maildesk_token', result.token)
  return result
}

export async function loginUser(credentials) {
  const result = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
  localStorage.setItem('maildesk_token', result.token)
  return result
}

export async function logoutUser() {
  try {
    await apiRequest('/auth/logout', { method: 'POST' })
  } finally {
    localStorage.removeItem('maildesk_token')
  }
}

export function getCurrentUser() {
  return apiRequest('/auth/me')
}

export async function getMessages(folder = 'inbox', search = '') {
  const params = new URLSearchParams({ folder, search })
  return apiRequest(`/messages?${params.toString()}`)
}

export function getMessageById(id) {
  return apiRequest(`/messages/${id}`)
}

export async function sendMessage(payload) {
  return apiRequest('/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function bulkMessageAction(action, ids, extra = {}) {
  return apiRequest('/messages/bulk', {
    method: 'PATCH',
    body: JSON.stringify({ action, ids, ...extra }),
  })
}

export async function updateMessage(id, action, extra = {}) {
  return apiRequest(`/messages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ action, ...extra }),
  })
}

export async function deleteMessage(id) {
  return apiRequest(`/messages/${id}`, {
    method: 'DELETE',
  })
}
