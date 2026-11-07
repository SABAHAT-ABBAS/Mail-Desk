import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createSecureContext, rootCertificates } from 'node:tls'
import { after, test } from 'node:test'
import { buildDatabaseConfig } from '../src/config/databaseConfig.js'

const temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), 'maildesk-db-config-'))
const caPath = path.join(temporaryDirectory, 'ca.pem')
writeFileSync(caPath, rootCertificates[0])

after(() => {
  rmSync(temporaryDirectory, { recursive: true, force: true })
})

const baseEnvironment = {
  DB_HOST: 'mysql.example.test',
  DB_PORT: '26143',
  DB_USER: 'maildesk_app',
  DB_PASSWORD: 'test-only-password',
  DB_NAME: 'maildesk',
}

test('requires explicit SSL configuration and complete database settings', () => {
  assert.throws(() => buildDatabaseConfig(baseEnvironment), /DB_SSL/)
  assert.throws(
    () => buildDatabaseConfig({ ...baseEnvironment, DB_SSL: 'true' }),
    /DB_SSL_CA/,
  )
  assert.throws(
    () => buildDatabaseConfig({ ...baseEnvironment, DB_PASSWORD: '', DB_SSL: 'false' }),
    /DB_PASSWORD/,
  )
})

test('enables TLS with CA and verifies certificate and hostname', () => {
  const config = buildDatabaseConfig({
    ...baseEnvironment,
    DB_SSL: 'true',
    DB_SSL_CA: caPath,
  })

  assert.equal(config.ssl.ca, rootCertificates[0])
  assert.equal(config.ssl.rejectUnauthorized, true)
  assert.equal(config.ssl.verifyIdentity, true)
  assert.equal(config.host, baseEnvironment.DB_HOST)
  assert.equal(config.port, Number(baseEnvironment.DB_PORT))
  assert.equal(config.database, baseEnvironment.DB_NAME)
  assert.equal(config.connectionLimit, 5)
  assert.equal(config.connectTimeout, 10000)
})

test('does not silently enable TLS when explicitly configured for a local provider', () => {
  const config = buildDatabaseConfig({
    ...baseEnvironment,
    DB_SSL: 'false',
  })

  assert.equal(config.ssl, undefined)
})

test('rejects invalid ports and unreadable CA paths without disclosing credentials', () => {
  assert.throws(
    () => buildDatabaseConfig({ ...baseEnvironment, DB_SSL: 'false', DB_PORT: '99999' }),
    /DB_PORT/,
  )
  assert.throws(
    () => buildDatabaseConfig({
      ...baseEnvironment,
      DB_SSL: 'true',
      DB_SSL_CA: path.join(temporaryDirectory, 'missing.pem'),
    }),
    /DB_SSL_CA must point to a readable CA certificate file/,
  )
})

test('rejects a CA file that is not a valid certificate', () => {
  const invalidCaPath = path.join(temporaryDirectory, 'invalid-ca.pem')
  writeFileSync(invalidCaPath, 'not a certificate')
  assert.throws(
    () => buildDatabaseConfig({
      ...baseEnvironment,
      DB_SSL: 'true',
      DB_SSL_CA: invalidCaPath,
    }),
    /DB_SSL_CA must contain a valid CA certificate/,
  )

  assert.doesNotThrow(() => createSecureContext({ ca: rootCertificates[0] }))
})
