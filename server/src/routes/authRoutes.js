import { Router } from 'express'
import {
  getUserForSession,
  loginUser,
  registerUser,
  revokeSession,
} from '../services/authService.js'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

const router = Router()

router.post('/register', asyncHandler(async (request, response) => {
  const result = await registerUser(request.body)
  response.status(201).json(result)
}))

router.post('/login', asyncHandler(async (request, response) => {
  const result = await loginUser(request.body)
  response.status(200).json(result)
}))

router.post('/logout', requireAuth, asyncHandler(async (request, response) => {
  await revokeSession({ userId: request.user.userId, jti: request.user.jti })
  response.status(200).json({ message: 'Logged out.' })
}))

router.get('/me', requireAuth, asyncHandler(async (request, response) => {
  const user = await getUserForSession(request.user.userId)
  if (!user) {
    return response.status(401).json({ error: 'Invalid or expired token.' })
  }

  response.status(200).json({ user })
}))

export default router
