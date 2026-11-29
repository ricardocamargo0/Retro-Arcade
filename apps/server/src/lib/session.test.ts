import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createSessionToken,
  createSocketToken,
  readSessionToken,
  readSocketToken,
} from './session.js'

process.env.JWT_SECRET = 'retro-arcade-test-secret-with-at-least-32-characters'

test('session tokens are accepted only by the HTTP session verifier', () => {
  const token = createSessionToken('user-123')
  assert.equal(readSessionToken(token), 'user-123')
  assert.equal(readSocketToken(token), null)
})

test('short-lived socket tokens are accepted only by the socket verifier', () => {
  const token = createSocketToken('user-456')
  assert.equal(readSocketToken(token), 'user-456')
  assert.equal(readSessionToken(token), null)
})

test('invalid tokens are rejected', () => {
  assert.equal(readSessionToken('not-a-token'), null)
  assert.equal(readSocketToken('not-a-token'), null)
})
