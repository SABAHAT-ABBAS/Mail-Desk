import jwt from 'jsonwebtoken'
import { jwtSecret } from '../config/env.js'
import { query } from '../config/db.js'

export async function requireAuth(request, response, next) {
  const authHeader = request.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null

  if (!token) {
    return response.status(401).json({ error: 'Authentication required.' })
  }

  let payload
  try {
    payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] })
  } catch {
    return response.status(401).json({ error: 'Invalid or expired token.' })
  }

  if (!payload.sub || !payload.jti || !/^\d+$/.test(payload.sub)) {
    return response.status(401).json({ error: 'Invalid or expired token.' })
  }

  try {
    const [sessions] = await query(
      `SELECT user_id
       FROM auth_sessions
       WHERE jti = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()
       LIMIT 1`,
      [payload.jti, Number(payload.sub)],
    )

    if (!sessions[0]) {
      return response.status(401).json({ error: 'Invalid or expired token.' })
    }

    request.user = {
      userId: Number(payload.sub),
      email: payload.email,
      jti: payload.jti,
    }
    return next()
  } catch (error) {
    return next(error)
  }
}
