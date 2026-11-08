import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildMessageSearchCondition } from '../src/services/messageSearch.js'

test('message search includes bodies and uses placeholders for user input', () => {
  const condition = buildMessageSearchCondition("body' OR 1=1 --")

  assert.match(condition.sql, /body LIKE \?/)
  assert.equal((condition.sql.match(/\?/g) || []).length, 5)
  assert.deepEqual(condition.values, Array(5).fill("%body' OR 1=1 --%"))
})

test('message search is omitted for an empty query', () => {
  assert.equal(buildMessageSearchCondition(''), null)
})
