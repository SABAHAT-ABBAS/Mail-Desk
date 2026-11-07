import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getIntegrationTestDatabase,
  verifyIntegrationTestDatabase,
} from '../src/config/integrationTestDatabase.js'

const baseEnvironment = {
  MAILDESK_RUN_DB_INTEGRATION_TESTS: 'true',
  DB_NAME: 'maildesk',
  MAILDESK_TEST_DATABASE: 'maildesk_integration_test',
}

test('rejects a missing integration-test opt-in', () => {
  const environment = { ...baseEnvironment }
  delete environment.MAILDESK_RUN_DB_INTEGRATION_TESTS
  assert.throws(
    () => getIntegrationTestDatabase(environment),
    /MAILDESK_RUN_DB_INTEGRATION_TESTS=true/,
  )
  assert.throws(
    () => getIntegrationTestDatabase({
      ...baseEnvironment,
      MAILDESK_RUN_DB_INTEGRATION_TESTS: 'false',
    }),
    /MAILDESK_RUN_DB_INTEGRATION_TESTS=true/,
  )
})

test('rejects the normal maildesk database as the test database', () => {
  assert.throws(
    () => getIntegrationTestDatabase({
      ...baseEnvironment,
      MAILDESK_TEST_DATABASE: 'maildesk',
    }),
    /separate database whose name ends in _test/,
  )
})

test('rejects a mismatched or incorrectly designated test database', () => {
  assert.throws(
    () => getIntegrationTestDatabase({
      ...baseEnvironment,
      MAILDESK_TEST_DATABASE: 'maildesk_stage',
    }),
    /separate database whose name ends in _test/,
  )
  assert.throws(
    () => getIntegrationTestDatabase({
      ...baseEnvironment,
      DB_NAME: 'maildesk_integration_test',
    }),
    /separate database whose name ends in _test/,
  )
})

test('accepts a separately designated database ending in _test', () => {
  assert.deepEqual(getIntegrationTestDatabase(baseEnvironment), {
    database: 'maildesk_integration_test',
  })
})

test('requires a verifiable active test database identity', async () => {
  await assert.rejects(
    verifyIntegrationTestDatabase({
      query: async () => [[{ selected_database: 'maildesk' }]],
    }, 'maildesk_integration_test'),
    /active database does not match/,
  )
  await assert.rejects(
    verifyIntegrationTestDatabase({
      query: async () => {
        throw new Error('connection failed')
      },
    }, 'maildesk_integration_test'),
    /connection failed/,
  )
  await assert.doesNotReject(
    verifyIntegrationTestDatabase({
      query: async () => [[{ selected_database: 'maildesk_integration_test' }]],
    }, 'maildesk_integration_test'),
  )
})
