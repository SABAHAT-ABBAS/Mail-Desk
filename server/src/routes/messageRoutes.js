import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import {
  createMessage,
  discardDraft,
  getMessageForUser,
  listMessagesForUser,
  markNotSpam,
  restoreMessages,
  sendDraft,
  toggleFlags,
  updateDraft,
  updateFolderForMessages,
  updateMessageReadState,
} from '../services/emailService.js'

const router = Router()
router.use(requireAuth)

function validMessageId(value) {
  return /^\d+$/.test(String(value)) && Number(value) > 0
}

router.get('/', asyncHandler(async (request, response) => {
  const { folder = 'inbox', search = '' } = request.query
  const result = await listMessagesForUser({
    userId: request.user.userId,
    folder,
    search,
  })
  response.status(200).json(result)
}))

router.post('/', asyncHandler(async (request, response) => {
  const message = await createMessage({
    userId: request.user.userId,
    sender: request.user.email,
    recipient: request.body?.to,
    subject: request.body?.subject,
    body: request.body?.body,
    folder: request.body?.folder || 'sent',
  })
  response.status(201).json({ message })
}))

router.patch('/bulk', asyncHandler(async (request, response) => {
  const { action, ids } = request.body || {}
  const userId = request.user.userId
  let messages

  if (action === 'markRead' || action === 'markUnread') {
    messages = await updateMessageReadState({
      userId,
      ids,
      isRead: action === 'markRead',
    })
  } else if (action === 'toggleStar' || action === 'toggleImportant') {
    messages = await toggleFlags({
      userId,
      ids,
      field: action === 'toggleStar' ? 'star' : 'important',
    })
  } else if (action === 'moveToFolder') {
    messages = await updateFolderForMessages({
      userId,
      ids,
      targetFolder: request.body?.targetFolder,
    })
  } else if (action === 'restore') {
    messages = await restoreMessages({ userId, ids })
  } else if (action === 'markNotSpam') {
    messages = await markNotSpam({ userId, ids })
  } else {
    return response.status(400).json({ error: 'Unsupported bulk operation.' })
  }

  response.status(200).json({ messages })
}))

router.get('/:id', asyncHandler(async (request, response) => {
  if (!validMessageId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid message ID.' })
  }

  const message = await getMessageForUser({
    userId: request.user.userId,
    id: Number(request.params.id),
  })
  if (!message) {
    return response.status(404).json({ error: 'Message not found.' })
  }

  response.status(200).json({ message })
}))

router.patch('/:id', asyncHandler(async (request, response) => {
  if (!validMessageId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid message ID.' })
  }

  const id = Number(request.params.id)
  const userId = request.user.userId
  const { action } = request.body || {}
  let message

  if (action === 'toggleStar' || action === 'toggleImportant') {
    const messages = await toggleFlags({
      userId,
      ids: [id],
      field: action === 'toggleStar' ? 'star' : 'important',
    })
    message = messages[0] || null
  } else if (action === 'moveToFolder') {
    const messages = await updateFolderForMessages({
      userId,
      ids: [id],
      targetFolder: request.body?.targetFolder,
    })
    message = messages[0] || null
  } else if (action === 'updateDraft') {
    message = await updateDraft({
      userId,
      id,
      recipient: request.body?.recipient,
      subject: request.body?.subject,
      body: request.body?.body,
    })
  } else if (action === 'sendDraft') {
    message = await sendDraft({
      userId,
      sender: request.user.email,
      id,
      recipient: request.body?.recipient,
      subject: request.body?.subject,
      body: request.body?.body,
    })
  } else {
    return response.status(400).json({ error: 'Unsupported message update operation.' })
  }

  if (!message) {
    return response.status(404).json({ error: 'Message not found.' })
  }

  response.status(200).json({ message })
}))

router.delete('/:id', asyncHandler(async (request, response) => {
  if (!validMessageId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid message ID.' })
  }

  const message = await discardDraft({
    userId: request.user.userId,
    id: Number(request.params.id),
  })
  if (!message) {
    return response.status(404).json({ error: 'Draft not found.' })
  }

  response.status(200).json({ message })
}))

export default router
