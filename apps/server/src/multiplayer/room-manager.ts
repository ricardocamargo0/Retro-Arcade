import { randomBytes, randomUUID } from 'node:crypto'
import type { RoomSummary, RoomVisibility } from '@retro-arcade/shared'

export type RoomPlayer = {
  socketId: string
  name: string
  userId?: string
  joinedAt: number
  side: 'left' | 'right'
}

export type ManagedRoom = {
  id: string
  code: string
  gameId: 'pong'
  visibility: RoomVisibility
  hostSocketId: string
  players: Map<string, RoomPlayer>
  status: 'waiting' | 'playing'
  createdAt: number
}

export type RoomJoinResult = {
  room: RoomSummary
  player: RoomPlayer
}

const MAX_PLAYERS = 2
const ROOM_CODE_LENGTH = 6

function makeCode(): string {
  return randomBytes(4).toString('hex').slice(0, ROOM_CODE_LENGTH).toUpperCase()
}

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return 'Visitante'
  const name = value
    .replace(/[<>\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 18)
  return name || 'Visitante'
}

export class RoomManager {
  private readonly rooms = new Map<string, ManagedRoom>()
  private readonly socketRooms = new Map<string, string>()

  private summary(room: ManagedRoom): RoomSummary {
    return {
      id: room.id,
      code: room.code,
      gameId: room.gameId,
      visibility: room.visibility,
      currentPlayers: room.players.size,
      maxPlayers: MAX_PLAYERS,
    }
  }

  listPublicRooms(): RoomSummary[] {
    return [...this.rooms.values()]
      .filter((room) => room.visibility === 'public' && room.status === 'waiting')
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((room) => this.summary(room))
  }

  createRoom(
    socketId: string,
    visibility: RoomVisibility,
    playerName: unknown,
    userId?: string,
  ): RoomJoinResult {
    this.leaveRoom(socketId)
    let code = makeCode()
    while ([...this.rooms.values()].some((room) => room.code === code)) code = makeCode()

    const player: RoomPlayer = {
      socketId,
      name: cleanName(playerName),
      userId,
      joinedAt: Date.now(),
      side: 'left',
    }
    const room: ManagedRoom = {
      id: randomUUID(),
      code,
      gameId: 'pong',
      visibility,
      hostSocketId: socketId,
      players: new Map([[socketId, player]]),
      status: 'waiting',
      createdAt: Date.now(),
    }
    this.rooms.set(room.id, room)
    this.socketRooms.set(socketId, room.id)
    return { room: this.summary(room), player }
  }

  joinRoom(
    socketId: string,
    codeValue: unknown,
    playerName: unknown,
    userId?: string,
  ): RoomJoinResult {
    this.leaveRoom(socketId)
    const code = typeof codeValue === 'string' ? codeValue.trim().toUpperCase() : ''
    const room = [...this.rooms.values()].find((candidate) => candidate.code === code)
    if (!room) throw new Error('ROOM_NOT_FOUND')
    if (room.status !== 'waiting' || room.players.size >= MAX_PLAYERS) throw new Error('ROOM_FULL')

    const player: RoomPlayer = {
      socketId,
      name: cleanName(playerName),
      userId,
      joinedAt: Date.now(),
      side: 'right',
    }
    room.players.set(socketId, player)
    this.socketRooms.set(socketId, room.id)
    if (room.players.size === MAX_PLAYERS) room.status = 'playing'
    return { room: this.summary(room), player }
  }

  getRoomBySocket(socketId: string): ManagedRoom | undefined {
    const roomId = this.socketRooms.get(socketId)
    return roomId ? this.rooms.get(roomId) : undefined
  }

  getRoomById(roomId: string): ManagedRoom | undefined {
    return this.rooms.get(roomId)
  }

  getSummary(roomId: string): RoomSummary | undefined {
    const room = this.rooms.get(roomId)
    return room ? this.summary(room) : undefined
  }

  leaveRoom(socketId: string): ManagedRoom | undefined {
    const roomId = this.socketRooms.get(socketId)
    if (!roomId) return undefined
    this.socketRooms.delete(socketId)
    const room = this.rooms.get(roomId)
    if (!room) return undefined
    room.players.delete(socketId)
    if (room.players.size === 0) {
      this.rooms.delete(roomId)
      return room
    }
    if (room.status === 'playing') room.status = 'waiting'
    if (room.hostSocketId === socketId) {
      room.hostSocketId = room.players.keys().next().value as string
      const newHost = room.players.get(room.hostSocketId)
      if (newHost) newHost.side = 'left'
    }
    return room
  }
}

export const roomManager = new RoomManager()
