const integrationOptIn = 'true'
const testDatabasePattern = /^[a-z][a-z0-9_]{0,58}_test$/i

export function getIntegrationTestDatabase(environment = process.env) {
  if (environment.MAILDESK_RUN_DB_INTEGRATION_TESTS !== integrationOptIn) {
    throw new Error('Set MAILDESK_RUN_DB_INTEGRATION_TESTS=true to enable database integration tests.')
  }

  const configuredDatabase = environment.DB_NAME?.trim()
  const testDatabase = environment.MAILDESK_TEST_DATABASE?.trim()
  if (!configuredDatabase) {
    throw new Error('DB_NAME must identify the normal application database.')
  }
  if (!testDatabase) {
    throw new Error('MAILDESK_TEST_DATABASE must identify a dedicated test database.')
  }
  if (
    testDatabase.toLowerCase() === 'maildesk' ||
    !testDatabasePattern.test(testDatabase) ||
    testDatabase.toLowerCase() === configuredDatabase.toLowerCase()
  ) {
    throw new Error('MAILDESK_TEST_DATABASE must be a separate database whose name ends in _test.')
  }

  return { database: testDatabase }
}

export async function verifyIntegrationTestDatabase(pool, expectedDatabase) {
  const [rows] = await pool.query('SELECT DATABASE() AS selected_database')
  if (rows.length !== 1 || rows[0].selected_database !== expectedDatabase) {
    throw new Error('The active database does not match MAILDESK_TEST_DATABASE.')
  }
}
