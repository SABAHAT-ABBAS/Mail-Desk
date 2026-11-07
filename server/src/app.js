import cors from 'cors'
import express from 'express'
import { checkDatabaseConnection } from './config/db.js'
import { asyncHandler } from './middleware/asyncHandler.js'
import authRoutes from './routes/authRoutes.js'
import messageRoutes from './routes/messageRoutes.js'

const app = express()

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', asyncHandler(async (_request, response) => {
  try {
    await checkDatabaseConnection()
    return response.status(200).json({
      status: 'ok',
      database: 'connected',
      service: 'maildesk-api',
    })
  } catch {
    return response.status(503).json({
      status: 'degraded',
      database: 'unavailable',
      service: 'maildesk-api',
    })
  }
}))

app.use('/api/auth', authRoutes)
app.use('/api/messages', messageRoutes)

app.use((_request, response) => {
  response.status(404).json({ error: 'Resource not found.' })
})

app.use((error, _request, response, _next) => {
  if (error.status && error.status < 500) {
    return response.status(error.status).json({ error: error.message })
  }

  if (error.status === 503) {
    return response.status(503).json({ error: 'Database unavailable.' })
  }

  if (error.type === 'entity.parse.failed' || error.status === 400) {
    return response.status(400).json({ error: 'Invalid request.' })
  }

  console.error('Unhandled API error:', error.name || 'Error')
  return response.status(500).json({ error: 'Internal server error.' })
})

export default app
