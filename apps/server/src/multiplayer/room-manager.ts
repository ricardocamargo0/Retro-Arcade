/**
 * RESPONSABILIDADE: Gerenciador de salas em memória. Controla criação, entrada, saída, limites, códigos e expiração.
 */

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
const MAX_ROOMS = 100
const WAITING_ROOM_TTL_MS = 15 * 60 * 1000
const PLAYING_ROOM_TTL_MS = 2 * 60 * 60 * 1000
const ROOM_CODE_LENGTH = 6

function makeCode(): string {
  return randomBytes(4).toString('hex').slice(0, ROOM_CODE_LENGTH).toUpperCase()
}

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return 'Visitante'
  const name = value
    .replace(/[<>\x00-\x1f]/g, '')
    .trim()
    .slice(0, 18)
  return name || 'Visitante'
}

// Mantém dois índices em memória: salas por ID e sala atual de cada socket.
// Isso permite localizar rapidamente o jogador quando ele envia um evento ou desconecta.
// Mantém dois índices em memória: salas por ID e sala atual de cada socket.
// Isso permite localizar rapidamente o jogador quando ele envia um evento ou desconecta.
// Dois índices em memória permitem localizar salas por ID e a sala atual de cada socket.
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

  // Remove salas expiradas e limpa também o índice de sockets para evitar referências órfãs.
  cleanupExpiredRooms(now = Date.now()): string[] {
    const expiredRoomIds: string[] = []
    for (const [roomId, room] of this.rooms) {
      const ttl = room.status === 'playing' ? PLAYING_ROOM_TTL_MS : WAITING_ROOM_TTL_MS
      if (now - room.createdAt < ttl) continue
      for (const socketId of room.players.keys()) this.socketRooms.delete(socketId)
      this.rooms.delete(roomId)
      expiredRoomIds.push(roomId)
    }
    return expiredRoomIds
  }

  listPublicRooms(): RoomSummary[] {
    this.cleanupExpiredRooms()
    return [...this.rooms.values()]
      .filter((room) => room.visibility === 'public' && room.status === 'waiting')
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((room) => this.summary(room))
  }

  // O criador entra como anfitrião e ocupa o lado esquerdo da partida.
  createRoom(
    socketId: string,
    visibility: RoomVisibility,
    playerName: unknown,
    userId?: string,
  ): RoomJoinResult {
    this.cleanupExpiredRooms()
    const previousRoom = this.getRoomBySocket(socketId)
    if (this.rooms.size - (previousRoom ? 1 : 0) >= MAX_ROOMS) {
      throw new Error('ROOM_LIMIT_REACHED')
    }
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

  // A entrada só é aceita enquanto a sala aguarda o segundo participante.
  joinRoom(
    socketId: string,
    codeValue: unknown,
    playerName: unknown,
    userId?: string,
  ): RoomJoinResult {
    this.cleanupExpiredRooms()
    const code = typeof codeValue === 'string' ? codeValue.trim().toUpperCase() : ''
    const room = [...this.rooms.values()].find((candidate) => candidate.code === code)
    if (!room) throw new Error('ROOM_NOT_FOUND')
    if (room.status !== 'waiting' || room.players.size >= MAX_PLAYERS) throw new Error('ROOM_FULL')

    this.leaveRoom(socketId)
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

  // Ao sair, encerra salas vazias ou transfere o papel de anfitrião para quem permaneceu.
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
