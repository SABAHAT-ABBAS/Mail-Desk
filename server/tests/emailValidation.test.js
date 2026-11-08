import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isValidEmail } from '../../shared/emailValidation.js'

test('accepts supported normal email addresses', () => {
  for (const address of [
    'user@gmail.com',
    'sabahat.abbas@gmail.com',
    'user123@outlook.com',
    'first.last@university.edu.pk',
    'user+tag@outlook.com',
  ]) {
    assert.equal(isValidEmail(address), true, address)
  }
})

test('rejects malformed or unsupported addresses', () => {
  for (const address of [
    'ghjksmxnb@hjssn.fhdewksd',
    'abc@gmail',
    'abc@.com',
    'abc@gmail.',
    'abc@@gmail.com',
    '@gmail.com',
    'abc gmail@gmail.com',
    'user..name@gmail.com',
    '.user@gmail.com',
    'user.@gmail.com',
    'user@-gmail.com',
    'user@gmail-.com',
    'user@gmail..com',
    ' user@gmail.com',
    'user@gmail.com ',
  ]) {
    assert.equal(isValidEmail(address), false, address)
  }
})
