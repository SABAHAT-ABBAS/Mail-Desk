import { query, withTransaction } from '../config/db.js'

const VALID_FOLDERS = new Set(['inbox', 'sent', 'drafts', 'archive', 'spam', 'trash'])
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export class InvalidMessageRequestError extends Error {
  constructor(message) {
    super(message)
    this.name = 'InvalidMessageRequestError'
    this.status = 400
  }
}

function mapMessage(row) {
  const date = row.created_at instanceof Date ? row.created_at : new Date(row.created_at)
  return {
    id: row.id,
    folder: row.folder,
    sender: row.sender,
    recipient: row.recipient,
    subject: row.subject,
    preview: row.preview,
    body: row.body || row.preview,
    date: row.date_label || new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(date),
    isRead: Boolean(row.is_read),
    isStarred: Boolean(row.is_starred),
    isImportant: Boolean(row.is_important),
    hasAttachment: Boolean(row.has_attachment),
    previousFolder: row.previous_folder,
  }
}

function validateIds(ids) {
  const values = Array.isArray(ids) ? ids : [ids]
  if (
    values.length < 1 ||
    values.length > 100 ||
    values.some((id) => !/^\d+$/.test(String(id)) || Number(id) < 1)
  ) {
    throw new InvalidMessageRequestError('Provide between 1 and 100 valid message IDs.')
  }

  return [...new Set(values.map(Number))]
}

function buildIdsClause(ids) {
  return ids.map(() => '?').join(', ')
}

function getOptionalText(value, label) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') {
    throw new InvalidMessageRequestError(`${label} must be text.`)
  }

  return value.trim()
}

export async function listMessagesForUser({ userId, folder = 'inbox', search = '' }) {
  const normalizedFolder = String(folder || 'inbox').toLowerCase()
  const normalizedSearch = String(search || '').trim()
  const conditions = ['user_id = ?']
  const values = [userId]

  if (normalizedFolder === 'starred') {
    conditions.push('is_starred = 1')
  } else if (normalizedFolder === 'important') {
    conditions.push('is_important = 1')
  } else if (normalizedFolder !== 'all') {
    if (!VALID_FOLDERS.has(normalizedFolder)) {
      throw new InvalidMessageRequestError('Unknown mail folder.')
    }

    conditions.push('folder = ?')
    values.push(normalizedFolder)
  }

  if (normalizedSearch) {
    const pattern = `%${normalizedSearch}%`
    conditions.push('(sender LIKE ? OR recipient LIKE ? OR subject LIKE ? OR preview LIKE ? OR body LIKE ?)')
    values.push(pattern, pattern, pattern, pattern, pattern)
  }

  const whereClause = conditions.join(' AND ')
  const [[rows], [countRows]] = await Promise.all([
    query(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages
       WHERE ${whereClause}
       ORDER BY created_at DESC, id DESC`,
      values,
    ),
    query(
      `SELECT
         SUM(folder = 'inbox') AS inbox,
         SUM(is_starred = 1) AS starred,
         SUM(is_important = 1) AS important,
         SUM(folder = 'sent') AS sent,
         SUM(folder = 'drafts') AS drafts,
         SUM(folder = 'archive') AS archive,
         SUM(folder = 'spam') AS spam,
         SUM(folder = 'trash') AS trash
       FROM messages
       WHERE user_id = ?`,
      [userId],
    ),
  ])
  const counts = Object.fromEntries(
    Object.entries(countRows[0] || {}).map(([key, value]) => [key, Number(value || 0)]),
  )

  return { messages: rows.map(mapMessage), counts }
}

export async function getMessageForUser({ userId, id }) {
  const [rows] = await query(
    `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
            is_read, is_starred, is_important, has_attachment, previous_folder, created_at
     FROM messages
     WHERE id = ? AND user_id = ?
     LIMIT 1`,
    [id, userId],
  )

  return rows[0] ? mapMessage(rows[0]) : null
}

export async function createMessage({ userId, sender, recipient, subject, body, folder = 'sent' }) {
  const normalizedFolder = typeof folder === 'string' ? folder.toLowerCase() : ''
  const normalizedRecipient = getOptionalText(recipient, 'Recipient')
  const normalizedSubject = getOptionalText(subject, 'Subject') || '(No subject)'
  const normalizedBody = getOptionalText(body, 'Message body')

  if (!['sent', 'drafts'].includes(normalizedFolder)) {
    throw new InvalidMessageRequestError('New messages can only be created as drafts or sent messages.')
  }

  if (
    normalizedRecipient.length > 160 ||
    (normalizedRecipient && !EMAIL_PATTERN.test(normalizedRecipient))
  ) {
    throw new InvalidMessageRequestError('Enter a valid recipient email address.')
  }
  if (normalizedFolder === 'sent' && !normalizedRecipient) {
    throw new InvalidMessageRequestError('A recipient is required to send a message.')
  }

  if (normalizedSubject.length > 255 || normalizedBody.length > 60000) {
    throw new InvalidMessageRequestError('Subject or message body is too long.')
  }

  const previewText = normalizedBody.replace(/\s+/g, ' ')
  const preview = previewText
    ? `${previewText.slice(0, 107)}${previewText.length > 107 ? '...' : ''}`
    : 'No message content yet.'
  const isRead = normalizedFolder === 'sent' ? 1 : 0

  const result = await withTransaction(async (connection) => {
    const [insertResult] = await connection.execute(
      `INSERT INTO messages
         (user_id, sender, recipient, subject, preview, body, folder, is_read, date_label)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Just now')`,
      [userId, sender, normalizedRecipient, normalizedSubject, preview, normalizedBody, normalizedFolder, isRead],
    )
    const [rows] = await connection.execute(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages WHERE id = ? AND user_id = ?`,
      [insertResult.insertId, userId],
    )
    return rows[0]
  })

  return mapMessage(result)
}

export async function toggleFlags({ userId, ids, field }) {
  const normalizedIds = validateIds(ids)
  const column = field === 'star' ? 'is_starred' : field === 'important' ? 'is_important' : null
  if (!column) {
    throw new InvalidMessageRequestError('Unknown message flag.')
  }

  return withTransaction(async (connection) => {
    await connection.execute(
      `UPDATE messages SET ${column} = 1 - ${column}
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)})`,
      [userId, ...normalizedIds],
    )
    const [rows] = await connection.execute(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)})`,
      [userId, ...normalizedIds],
    )
    return rows.map(mapMessage)
  })
}

export async function updateMessageReadState({ userId, ids, isRead }) {
  const normalizedIds = validateIds(ids)
  return withTransaction(async (connection) => {
    await connection.execute(
      `UPDATE messages SET is_read = ?
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)})`,
      [Number(Boolean(isRead)), userId, ...normalizedIds],
    )
    const [rows] = await connection.execute(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)})`,
      [userId, ...normalizedIds],
    )
    return rows.map(mapMessage)
  })
}

export async function updateFolderForMessages({ userId, ids, targetFolder }) {
  const normalizedIds = validateIds(ids)
  const folder = String(targetFolder || '').toLowerCase()
  if (!VALID_FOLDERS.has(folder)) {
    throw new InvalidMessageRequestError('Unknown destination folder.')
  }

  return withTransaction(async (connection) => {
    await connection.execute(
      `UPDATE messages
       SET previous_folder = CASE
             WHEN ? IN ('archive', 'spam', 'trash') AND folder <> ? THEN folder
             ELSE previous_folder
           END,
           folder = ?
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)})`,
      [folder, folder, folder, userId, ...normalizedIds],
    )
    const [rows] = await connection.execute(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)})`,
      [userId, ...normalizedIds],
    )
    return rows.map(mapMessage)
  })
}

async function restore({ userId, ids, spamOnly = false }) {
  const normalizedIds = validateIds(ids)
  const sourceCondition = spamOnly ? "AND folder = 'spam'" : "AND folder IN ('archive', 'spam', 'trash')"

  return withTransaction(async (connection) => {
    await connection.execute(
      `UPDATE messages
       SET folder = CASE
             WHEN previous_folder IS NULL OR previous_folder IN ('spam', 'trash') THEN 'inbox'
             ELSE previous_folder
           END,
           previous_folder = NULL
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)}) ${sourceCondition}`,
      [userId, ...normalizedIds],
    )
    const [rows] = await connection.execute(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages
       WHERE user_id = ? AND id IN (${buildIdsClause(normalizedIds)})`,
      [userId, ...normalizedIds],
    )
    return rows.map(mapMessage)
  })
}

export function restoreMessages({ userId, ids }) {
  return restore({ userId, ids })
}

export function markNotSpam({ userId, ids }) {
  return restore({ userId, ids, spamOnly: true })
}

export async function updateDraft({ userId, id, recipient, subject, body }) {
  const normalizedRecipient = getOptionalText(recipient, 'Recipient')
  const normalizedSubject = getOptionalText(subject, 'Subject') || '(No subject)'
  const normalizedBody = getOptionalText(body, 'Message body')

  if (
    normalizedRecipient.length > 160 ||
    (normalizedRecipient && !EMAIL_PATTERN.test(normalizedRecipient)) ||
    normalizedSubject.length > 255 ||
    normalizedBody.length > 60000
  ) {
    throw new InvalidMessageRequestError('Draft fields contain invalid or overly long values.')
  }

  const previewText = normalizedBody.replace(/\s+/g, ' ')
  const preview = previewText
    ? `${previewText.slice(0, 107)}${previewText.length > 107 ? '...' : ''}`
    : 'No message content yet.'

  const [result] = await query(
    `UPDATE messages SET recipient = ?, subject = ?, body = ?, preview = ?
     WHERE id = ? AND user_id = ? AND folder = 'drafts'`,
    [normalizedRecipient, normalizedSubject, normalizedBody, preview, id, userId],
  )
  if (result.affectedRows === 0) {
    const unchangedDraft = await getMessageForUser({ userId, id })
    return unchangedDraft?.folder === 'drafts' ? unchangedDraft : null
  }

  return getMessageForUser({ userId, id })
}

export async function sendDraft({ userId, sender, id, recipient, subject, body }) {
  const normalizedRecipient = getOptionalText(recipient, 'Recipient')
  const normalizedSubject = getOptionalText(subject, 'Subject') || '(No subject)'
  const normalizedBody = getOptionalText(body, 'Message body')

  if (
    normalizedRecipient.length > 160 ||
    !EMAIL_PATTERN.test(normalizedRecipient) ||
    normalizedSubject.length > 255 ||
    normalizedBody.length > 60000
  ) {
    throw new InvalidMessageRequestError('Draft fields contain invalid or overly long values.')
  }

  const bodyPreview = normalizedBody.replace(/\s+/g, ' ')
  const preview = bodyPreview
    ? `${bodyPreview.slice(0, 107)}${bodyPreview.length > 107 ? '...' : ''}`
    : 'No message content yet.'

  return withTransaction(async (connection) => {
    const [result] = await connection.execute(
      `UPDATE messages
       SET recipient = ?, subject = ?, body = ?, preview = ?, folder = 'sent',
           sender = ?, is_read = 1, date_label = 'Just now'
       WHERE id = ? AND user_id = ? AND folder = 'drafts'`,
      [normalizedRecipient, normalizedSubject, normalizedBody, preview, sender, id, userId],
    )
    if (result.affectedRows === 0) return null

    const [rows] = await connection.execute(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages WHERE id = ? AND user_id = ?`,
      [id, userId],
    )
    return mapMessage(rows[0])
  })
}

export async function discardDraft({ userId, id }) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.execute(
      `SELECT id, folder, sender, recipient, subject, preview, body, date_label,
              is_read, is_starred, is_important, has_attachment, previous_folder, created_at
       FROM messages WHERE id = ? AND user_id = ? AND folder = 'drafts' LIMIT 1`,
      [id, userId],
    )
    if (!rows[0]) return null

    await connection.execute(
      "DELETE FROM messages WHERE id = ? AND user_id = ? AND folder = 'drafts'",
      [id, userId],
    )
    return mapMessage(rows[0])
  })
}
