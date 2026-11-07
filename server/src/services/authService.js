import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'
import { jwtSecret } from '../config/env.js'
import { query, withTransaction } from '../config/db.js'

const TOKEN_LIFETIME_SECONDS = 12 * 60 * 60
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export class AuthenticationError extends Error {
  constructor(message = 'Invalid email or password.') {
    super(message)
    this.name = 'AuthenticationError'
    this.status = 401
  }
}

export class DuplicateAccountError extends Error {
  constructor() {
    super('An account with this email already exists.')
    this.name = 'DuplicateAccountError'
    this.status = 409
  }
}

export class InvalidRequestError extends Error {
  constructor(message) {
    super(message)
    this.name = 'InvalidRequestError'
    this.status = 400
  }
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profileImage: user.profile_image ?? null,
  }
}

function issueToken(connection, user) {
  const jti = randomUUID()
  const token = jwt.sign(
    { sub: String(user.id), email: user.email },
    jwtSecret,
    { expiresIn: TOKEN_LIFETIME_SECONDS, jwtid: jti },
  )

  return connection
    .execute(
      'INSERT INTO auth_sessions (jti, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR))',
      [jti, user.id],
    )
    .then(() => ({ token, jti }))
}

export async function registerUser(input) {
  const { name, email, password } = input || {}
  const normalizedName = typeof name === 'string' ? name.trim() : ''
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const normalizedPassword = typeof password === 'string' ? password : ''

  if (!normalizedName || normalizedName.length > 120) {
    throw new InvalidRequestError('Name is required and must be 120 characters or fewer.')
  }

  if (!EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 160) {
    throw new InvalidRequestError('Enter a valid email address.')
  }

  if (normalizedPassword.length < 8 || Buffer.byteLength(normalizedPassword, 'utf8') > 72) {
    throw new InvalidRequestError('Password must be between 8 and 72 characters.')
  }

  const passwordHash = await bcrypt.hash(normalizedPassword, 12)

  try {
    return await withTransaction(async (connection) => {
      const [result] = await connection.execute(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
        [normalizedName, normalizedEmail, passwordHash],
      )
      const user = {
        id: result.insertId,
        name: normalizedName,
        email: normalizedEmail,
        profile_image: null,
      }
      const session = await issueToken(connection, user)

      return { user: publicUser(user), token: session.token }
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new DuplicateAccountError()
    }

    throw error
  }
}

export async function loginUser(input) {
  const { email, password } = input || {}
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const normalizedPassword = typeof password === 'string' ? password : ''

  if (!normalizedEmail || !normalizedPassword) {
    throw new InvalidRequestError('Email and password are required.')
  }
  if (Buffer.byteLength(normalizedPassword, 'utf8') > 72) {
    throw new InvalidRequestError('Password cannot exceed 72 UTF-8 bytes.')
  }

  const [users] = await query(
    'SELECT id, name, email, password_hash, profile_image FROM users WHERE email = ? LIMIT 1',
    [normalizedEmail],
  )
  const user = users[0]

  if (!user || !(await bcrypt.compare(normalizedPassword, user.password_hash))) {
    throw new AuthenticationError()
  }

  const session = await withTransaction((connection) => issueToken(connection, user))
  return { user: publicUser(user), token: session.token }
}

export async function getUserForSession(userId) {
  const [users] = await query(
    'SELECT id, name, email, profile_image FROM users WHERE id = ? LIMIT 1',
    [userId],
  )

  return users[0] ? publicUser(users[0]) : null
}

export async function revokeSession({ userId, jti }) {
  await query(
    'UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE jti = ? AND user_id = ? AND revoked_at IS NULL',
    [jti, userId],
  )
}
