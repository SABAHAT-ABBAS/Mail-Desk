import './config/env.js'
import app from './app.js'
import { pool } from './config/db.js'

const PORT = Number(process.env.PORT || 5000)
const server = app.listen(PORT, () => {
  console.log(`MailDesk API listening on port ${PORT}`)
})

async function shutdown() {
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
