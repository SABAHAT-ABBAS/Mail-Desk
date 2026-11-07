import './env.js'
import mysql from 'mysql2/promise'
import { buildDatabaseConfig } from './databaseConfig.js'

export const pool = mysql.createPool(buildDatabaseConfig())

export class DatabaseUnavailableError extends Error {
  constructor(code) {
    super('Database unavailable.')
    this.name = 'DatabaseUnavailableError'
    this.status = 503
    this.code = code
  }
}

const unavailableCodes = new Set([
  'CR_SERVER_GONE_ERROR',
  'CR_SERVER_LOST',
  'ECONNREFUSED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'HANDSHAKE_SSL_ERROR',
  'ECONNRESET',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'ERR_SSL_WRONG_VERSION_NUMBER',
  'CERT_HAS_EXPIRED',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
])

export async function query(sql, values = []) {
  try {
    return await pool.execute(sql, values)
  } catch (error) {
    if (unavailableCodes.has(error.code)) {
      throw new DatabaseUnavailableError(error.code)
    }

    throw error
  }
}

export async function withTransaction(operation) {
  let connection

  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()
    const result = await operation(connection)
    await connection.commit()
    return result
  } catch (error) {
    if (connection) {
      await connection.rollback()
    }

    if (unavailableCodes.has(error.code)) {
      throw new DatabaseUnavailableError(error.code)
    }

    throw error
  } finally {
    connection?.release()
  }
}

export async function checkDatabaseConnection() {
  await query('SELECT 1')
  return true
}

export function isDatabaseUnavailable(error) {
  return error instanceof DatabaseUnavailableError
}
