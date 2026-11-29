import test from 'node:test'
import assert from 'node:assert/strict'
import { RoomManager } from './room-manager.js'

test('room accepts at most two players and promotes the remaining player', () => {
  const manager = new RoomManager()
  const first = manager.createRoom('socket-1', 'public', 'Jogador 1')
  manager.joinRoom('socket-2', first.room.code, 'Jogador 2')

  assert.equal(manager.getRoomById(first.room.id)?.players.size, 2)
  assert.throws(() => manager.joinRoom('socket-3', first.room.code, 'Jogador 3'), /ROOM_FULL/)

  const remaining = manager.leaveRoom('socket-1')
  assert.equal(remaining?.hostSocketId, 'socket-2')
  assert.equal(remaining?.players.get('socket-2')?.side, 'left')
  assert.equal(remaining?.status, 'waiting')
})

test('a failed room join does not remove the player from their current room', () => {
  const manager = new RoomManager()
  const room = manager.createRoom('socket-1', 'public', 'Jogador 1')

  assert.throws(() => manager.joinRoom('socket-1', 'INVALID', 'Jogador 1'), /ROOM_NOT_FOUND/)
  assert.equal(manager.getRoomBySocket('socket-1')?.id, room.room.id)
})

test('expired waiting rooms are removed with their socket mappings', () => {
  const manager = new RoomManager()
  const room = manager.createRoom('socket-1', 'public', 'Jogador 1')
  const removed = manager.cleanupExpiredRooms(Date.now() + 16 * 60 * 1000)

  assert.deepEqual(removed, [room.room.id])
  assert.equal(manager.getRoomById(room.room.id), undefined)
  assert.equal(manager.getRoomBySocket('socket-1'), undefined)
})
