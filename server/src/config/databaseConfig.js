import { readFileSync } from 'node:fs'
import { X509Certificate } from 'node:crypto'
import path from 'node:path'
import { createSecureContext } from 'node:tls'

function requiredValue(environment, key) {
  const value = environment[key]?.trim()
  if (!value) {
    throw new Error(`${key} must be configured.`)
  }

  return value
}

function parsePort(value) {
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port.')
  }

  return port
}

function parseSslSetting(value) {
  if (value === 'true') return true
  if (value === 'false') return false
  throw new Error('DB_SSL must be set to true or false.')
}

export function buildDatabaseConfig(environment = process.env) {
  const host = requiredValue(environment, 'DB_HOST')
  const user = requiredValue(environment, 'DB_USER')
  const password = requiredValue(environment, 'DB_PASSWORD')
  const database = requiredValue(environment, 'DB_NAME')
  const port = parsePort(environment.DB_PORT)
  const sslEnabled = parseSslSetting(environment.DB_SSL)

  let ssl
  if (sslEnabled) {
    const caPath = requiredValue(environment, 'DB_SSL_CA')
    let ca
    try {
      ca = readFileSync(path.resolve(caPath), 'utf8')
    } catch {
      throw new Error('DB_SSL_CA must point to a readable CA certificate file.')
    }

    if (!ca.trim()) {
      throw new Error('DB_SSL_CA must point to a non-empty CA certificate file.')
    }

    try {
      const certificates = ca.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || []
      if (!certificates.length || certificates.some((certificate) => !new X509Certificate(certificate).ca)) {
        throw new Error('Invalid CA certificate.')
      }
      createSecureContext({ ca })
    } catch {
      throw new Error('DB_SSL_CA must contain a valid CA certificate.')
    }

    ssl = {
      ca,
      rejectUnauthorized: true,
      verifyIdentity: true,
    }
  }

  return {
    host,
    port,
    user,
    password,
    database,
    ssl,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 10,
    connectTimeout: 10000,
    enableKeepAlive: true,
  }
}
