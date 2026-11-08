import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { after, before, test } from 'node:test'
import {
  getIntegrationTestDatabase,
  verifyIntegrationTestDatabase,
} from '../src/config/integrationTestDatabase.js'

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) })
if (!Object.hasOwn(process.env, 'MAILDESK_RUN_DB_INTEGRATION_TESTS')) {
  test('Aiven integration tests require explicit opt-in and an isolated test database', {
    skip: 'Set MAILDESK_RUN_DB_INTEGRATION_TESTS=true and MAILDESK_TEST_DATABASE to a separate *_test database.',
  }, () => {})
} else {
  const { database: testDatabase } = getIntegrationTestDatabase()
  process.env.DB_NAME = testDatabase

  const [{ default: app }, { pool }] = await Promise.all([
    import('../src/app.js'),
    import('../src/config/db.js'),
  ])

  let server
  let baseUrl
  const createdUsers = []

  before(async () => {
    await verifyIntegrationTestDatabase(pool, testDatabase)
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    const address = server.address()
    baseUrl = `http://127.0.0.1:${address.port}`
  })

  after(async () => {
    try {
      if (createdUsers.length) {
        await verifyIntegrationTestDatabase(pool, testDatabase)
        for (const user of createdUsers) {
          await pool.execute('DELETE FROM users WHERE id = ? AND email = ?', [user.id, user.email])
        }
      }
    } finally {
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()))
        })
      }
      await pool.end()
    }
  })

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

  return {
    status: response.status,
    body: await response.json(),
  }
}

async function findOpenPort() {
  const portServer = createServer()
  await new Promise((resolve, reject) => {
    portServer.once('error', reject)
    portServer.listen(0, '127.0.0.1', resolve)
  })
  const { port } = portServer.address()
  await new Promise((resolve, reject) => {
    portServer.close((error) => (error ? reject(error) : resolve()))
  })
  return port
}

async function startBackendProcess() {
  const port = await findOpenPort()
  const entryPoint = fileURLToPath(new URL('../src/index.js', import.meta.url))
  const child = spawn(process.execPath, [entryPoint], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  })
  let spawnError
  child.once('error', (error) => {
    spawnError = error
  })
  const processUrl = `http://127.0.0.1:${port}`

  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (spawnError) {
      throw spawnError
    }
    if (child.exitCode !== null) {
      throw new Error('Backend process exited before becoming ready.')
    }

    try {
      const response = await fetch(`${processUrl}/api/health`)
      if (response.status === 200) {
        return { child, url: processUrl }
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }

  child.kill()
  throw new Error('Backend process did not become ready.')
}

async function stopBackendProcess(child) {
  if (child.exitCode !== null || child.signalCode !== null) return

  const exited = new Promise((resolve) => child.once('exit', resolve))
  child.kill()
  await exited
}

test('health reports the API and verified test database as connected', async () => {
  const result = await request('/api/health')
  assert.equal(result.body.service, 'maildesk-api')
  assert.equal(result.body.database, 'connected')
  assert.equal(result.body.status, 'ok')
  assert.equal(result.status, 200)
})

test('protected routes reject missing and invalid tokens', async () => {
  const missing = await request('/api/messages')
  const invalid = await request('/api/messages', { token: 'not-a-valid-token' })
  assert.equal(missing.status, 401)
  assert.equal(invalid.status, 401)
})

test('MySQL auth, persistence, logout, and message ownership', async () => {
  const suffix = `${Date.now()}-${randomBytes(4).toString('hex')}`
  const emailA = `maildesk-a-${suffix}@example.test`
  const emailB = `maildesk-b-${suffix}@example.test`
  const passwordA = randomBytes(24).toString('base64url')
  const passwordB = randomBytes(24).toString('base64url')
  let backendProcess

  try {
    await verifyIntegrationTestDatabase(pool, testDatabase)
    backendProcess = await startBackendProcess()
    baseUrl = backendProcess.url

    const [tableRows] = await pool.query(
      `SELECT table_name AS table_name FROM information_schema.tables
       WHERE table_schema = DATABASE()`,
    )
    const availableTables = new Set(tableRows.map((row) => row.table_name))
    for (const table of ['schema_migrations', 'users', 'auth_sessions', 'messages', 'attachments']) {
      assert.equal(availableTables.has(table), true, `Expected database table ${table}.`)
    }

    const invalidEmail = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Invalid Email', email: 'not-an-email', password: passwordA },
    })
    assert.equal(invalidEmail.status, 400)

    const registeredA = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Test A', email: emailA, password: passwordA },
    })
    const registeredB = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Test B', email: emailB, password: passwordB },
    })
    assert.equal(registeredA.status, 201)
    assert.ok(registeredA.body.user.id)
    createdUsers.push({ id: registeredA.body.user.id, email: emailA })
    assert.equal(registeredB.status, 201)
    assert.ok(registeredB.body.user.id)
    createdUsers.push({ id: registeredB.body.user.id, email: emailB })
    assert.equal(JSON.stringify(registeredA.body).includes('password_hash'), false)
    assert.equal(JSON.stringify(registeredA.body).includes(passwordA), false)

    const [storedUsers] = await pool.execute(
      'SELECT password_hash FROM users WHERE id = ?',
      [registeredA.body.user.id],
    )
    assert.equal(storedUsers.length, 1)
    assert.notEqual(storedUsers[0].password_hash, passwordA)
    assert.equal(await bcrypt.compare(passwordA, storedUsers[0].password_hash), true)

    const duplicate = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Test A', email: emailA, password: passwordA },
    })
    assert.equal(duplicate.status, 409)

    const login = await request('/api/auth/login', {
      method: 'POST',
      body: { email: emailA, password: passwordA },
    })
    const badPassword = await request('/api/auth/login', {
      method: 'POST',
      body: { email: emailA, password: `${passwordA}wrong` },
    })
    assert.equal(login.status, 200)
    assert.equal(badPassword.status, 401)
    const validLoginSession = await request('/api/auth/me', { token: login.body.token })
    const validSessionB = await request('/api/auth/me', { token: registeredB.body.token })
    assert.equal(validLoginSession.status, 200)
    assert.equal(validSessionB.body.user.id, registeredB.body.user.id)

    const tokenA = registeredA.body.token
    const tokenB = registeredB.body.token
    const sessionJti = JSON.parse(Buffer.from(tokenA.split('.')[1], 'base64url').toString('utf8')).jti
    const [sessions] = await pool.execute(
      'SELECT user_id, revoked_at FROM auth_sessions WHERE jti = ?',
      [sessionJti],
    )
    assert.equal(sessions.length, 1)
    assert.equal(sessions[0].user_id, registeredA.body.user.id)
    assert.equal(sessions[0].revoked_at, null)

    const created = await request('/api/messages', {
      method: 'POST',
      token: tokenA,
      body: {
        to: 'recipient@example.test',
        subject: `Ownership test ${suffix}`,
        body: `BodySearchMarker-${suffix}`,
        folder: 'sent',
      },
    })
    assert.equal(created.status, 201)
    const messageId = created.body.message.id
    const userARead = await request(`/api/messages/${messageId}`, { token: tokenA })
    const userBRead = await request(`/api/messages/${messageId}`, { token: tokenB })
    assert.equal(userARead.status, 200)
    assert.equal(userBRead.status, 404)

    const bodySearch = await request(
      `/api/messages?folder=all&search=${encodeURIComponent(`BodySearchMarker-${suffix}`)}`,
      { token: tokenA },
    )
    assert.equal(bodySearch.status, 200)
    assert.equal(bodySearch.body.messages.some((message) => message.id === messageId), true)

    const [messageCountBeforeRefresh] = await pool.execute(
      'SELECT COUNT(*) AS message_count FROM messages WHERE user_id = ?',
      [registeredA.body.user.id],
    )
    const refreshFirst = await request('/api/messages?folder=all', { token: tokenA })
    const refreshSecond = await request('/api/messages?folder=all', { token: tokenA })
    const [messageCountAfterRefresh] = await pool.execute(
      'SELECT COUNT(*) AS message_count FROM messages WHERE user_id = ?',
      [registeredA.body.user.id],
    )
    assert.equal(refreshFirst.status, 200)
    assert.equal(refreshSecond.status, 200)
    assert.equal(
      refreshSecond.body.messages.filter((message) => message.id === messageId).length,
      1,
    )
    assert.equal(
      Number(messageCountAfterRefresh[0].message_count),
      Number(messageCountBeforeRefresh[0].message_count),
    )

    const userBList = await request('/api/messages?folder=all', { token: tokenB })
    const userAList = await request('/api/messages?folder=all', { token: tokenA })
    assert.equal(userBList.status, 200, userBList.body.error)
    assert.equal(userAList.status, 200, userAList.body.error)
    assert.equal(userBList.body.messages.some((message) => message.id === messageId), false)
    assert.equal(userAList.body.messages.some((message) => message.id === messageId), true)

    for (const body of [
      { action: 'toggleStar' },
      { action: 'moveToFolder', targetFolder: 'trash' },
    ]) {
      const forbiddenChange = await request(`/api/messages/${messageId}`, {
        method: 'PATCH',
        token: tokenB,
        body,
      })
      assert.equal(forbiddenChange.status, 404)
    }
    const forbiddenDelete = await request(`/api/messages/${messageId}`, {
      method: 'DELETE',
      token: tokenB,
    })
    assert.equal(forbiddenDelete.status, 404)

    const createdB = await request('/api/messages', {
      method: 'POST',
      token: tokenB,
      body: {
        to: 'recipient@example.test',
        subject: `Private to B ${suffix}`,
        body: 'This message belongs only to account B.',
        folder: 'sent',
      },
    })
    assert.equal(createdB.status, 201)
    const messageIdB = createdB.body.message.id
    const userAReadB = await request(`/api/messages/${messageIdB}`, { token: tokenA })
    const userAChangeB = await request(`/api/messages/${messageIdB}`, {
      method: 'PATCH',
      token: tokenA,
      body: { action: 'toggleStar' },
    })
    const userAMoveB = await request(`/api/messages/${messageIdB}`, {
      method: 'PATCH',
      token: tokenA,
      body: { action: 'moveToFolder', targetFolder: 'trash' },
    })
    const userADeleteB = await request(`/api/messages/${messageIdB}`, {
      method: 'DELETE',
      token: tokenA,
    })
    assert.equal(userAReadB.status, 404)
    assert.equal(userAChangeB.status, 404)
    assert.equal(userAMoveB.status, 404)
    assert.equal(userADeleteB.status, 404)

    const createdDraft = await request('/api/messages', {
      method: 'POST',
      token: tokenA,
      body: { to: '', subject: '', body: '', folder: 'drafts' },
    })
    const createdDraftB = await request('/api/messages', {
      method: 'POST',
      token: tokenB,
      body: { to: '', subject: '', body: '', folder: 'drafts' },
    })
    assert.equal(createdDraft.status, 201)
    assert.equal(createdDraftB.status, 201)
    const draftId = createdDraft.body.message.id
    const draftIdB = createdDraftB.body.message.id
    const updatedDraft = await request(`/api/messages/${draftId}`, {
      method: 'PATCH',
      token: tokenA,
      body: {
        action: 'updateDraft',
        recipient: 'draft-recipient@example.test',
        subject: 'Saved draft',
        body: 'Draft changes persist.',
      },
    })
    assert.equal(updatedDraft.status, 200)
    assert.equal(updatedDraft.body.message.body, 'Draft changes persist.')

    const outsiderDraftRead = await request(`/api/messages/${draftIdB}`, { token: tokenA })
    const outsiderDraftUpdate = await request(`/api/messages/${draftIdB}`, {
      method: 'PATCH',
      token: tokenA,
      body: {
        action: 'updateDraft',
        recipient: 'unauthorized@example.test',
        subject: 'Unauthorized',
        body: 'Should not update.',
      },
    })
    const outsiderDraftDelete = await request(`/api/messages/${draftIdB}`, {
      method: 'DELETE',
      token: tokenA,
    })
    assert.equal(outsiderDraftRead.status, 404)
    assert.equal(outsiderDraftUpdate.status, 404)
    assert.equal(outsiderDraftDelete.status, 404)

    const search = await request(`/api/messages?folder=all&search=${encodeURIComponent(suffix)}`, {
      token: tokenA,
    })
    assert.equal(search.body.messages.some((message) => message.id === messageId), true)

    const markRead = await request('/api/messages/bulk', {
      method: 'PATCH',
      token: tokenA,
      body: { action: 'markRead', ids: [messageId] },
    })
    const markUnread = await request('/api/messages/bulk', {
      method: 'PATCH',
      token: tokenA,
      body: { action: 'markUnread', ids: [messageId] },
    })
    assert.equal(markRead.body.messages[0].isRead, true)
    assert.equal(markUnread.body.messages[0].isRead, false)

    let updated = await request(`/api/messages/${messageId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { action: 'toggleStar' },
    })
    assert.equal(updated.body.message.isStarred, true)
    updated = await request(`/api/messages/${messageId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { action: 'toggleStar' },
    })
    assert.equal(updated.body.message.isStarred, false)
    updated = await request(`/api/messages/${messageId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { action: 'toggleImportant' },
    })
    assert.equal(updated.body.message.isImportant, true)

    for (const [folder, action] of [
      ['archive', 'restore'],
      ['spam', 'markNotSpam'],
      ['trash', 'restore'],
    ]) {
      const moved = await request(`/api/messages/${messageId}`, {
        method: 'PATCH',
        token: tokenA,
        body: { action: 'moveToFolder', targetFolder: folder },
      })
      assert.equal(moved.body.message.folder, folder)
      const restored = await request('/api/messages/bulk', {
        method: 'PATCH',
        token: tokenA,
        body: { action, ids: [messageId] },
      })
      assert.equal(restored.body.messages[0].folder, 'sent')
    }

    const [persistedRows] = await pool.execute(
      `SELECT id, user_id, is_read, is_starred, is_important, folder
       FROM messages WHERE id = ? AND user_id = ?`,
      [messageId, registeredA.body.user.id],
    )
    assert.equal(persistedRows.length, 1)
    assert.equal(Number(persistedRows[0].is_read), 0)
    assert.equal(Number(persistedRows[0].is_starred), 0)
    assert.equal(Number(persistedRows[0].is_important), 1)
    assert.equal(persistedRows[0].folder, 'sent')

    await stopBackendProcess(backendProcess.child)
    backendProcess = await startBackendProcess()
    baseUrl = backendProcess.url
    const afterRestart = await request(`/api/messages/${messageId}`, { token: tokenA })
    const draftAfterRestart = await request(`/api/messages/${draftId}`, { token: tokenA })
    assert.equal(afterRestart.status, 200)
    assert.equal(afterRestart.body.message.isImportant, true)
    assert.equal(draftAfterRestart.status, 200)
    assert.equal(draftAfterRestart.body.message.body, 'Draft changes persist.')

    const deletedDraft = await request(`/api/messages/${draftId}`, {
      method: 'DELETE',
      token: tokenA,
    })
    assert.equal(deletedDraft.status, 200)

    const logout = await request('/api/auth/logout', { method: 'POST', token: tokenA })
    const afterLogout = await request('/api/auth/me', { token: tokenA })
    const protectedAfterLogout = await request('/api/messages', { token: tokenA })
    assert.equal(logout.status, 200)
    assert.equal(afterLogout.status, 401)
    assert.equal(protectedAfterLogout.status, 401)
    const [revokedSessions] = await pool.execute(
      'SELECT revoked_at FROM auth_sessions WHERE jti = ? AND user_id = ?',
      [sessionJti, registeredA.body.user.id],
    )
    assert.equal(revokedSessions.length, 1)
    assert.ok(revokedSessions[0].revoked_at)
  } finally {
    if (backendProcess) {
      await stopBackendProcess(backendProcess.child)
    }
  }
})
}
