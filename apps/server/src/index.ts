import './lib/env.js'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import authRoutes from './routes/auth.js'
import scoreRoutes from './routes/scores.js'
import { connectDatabase, databaseStatus, prisma } from './lib/prisma.js'
import { roomManager } from './multiplayer/room-manager.js'
import { PongEngine } from './multiplayer/pong-engine.js'

const app = express()
const httpServer = createServer(app)
const port = Number(process.env.PORT ?? 4000)
const allowedOrigins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5174')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
}

app.use(helmet())
app.use(cors(corsOptions))
app.use(express.json({ limit: '32kb' }))
app.use(cookieParser())
app.use((request, response, next) => {
  const origin = request.get('origin')
  if (origin && !allowedOrigins.includes(origin)) {
    response.status(403).json({ error: 'Origem não autorizada.', code: 'ORIGIN_FORBIDDEN' })
    return
  }
  next()
})

app.get('/api/health', (_request, response) => {
  response.json({
    status: databaseStatus === 'connected' ? 'ok' : 'degraded',
    application: 'Retro Arcade API',
    database: databaseStatus,
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/auth', authRoutes)
app.use('/api', scoreRoutes)

const io = new Server(httpServer, { cors: corsOptions })
const pongEngine = new PongEngine(io)

function roomSnapshot(roomId: string) {
  const room = roomManager.getRoomById(roomId)
  if (!room) return { room: null, players: [] }
  return {
    room: roomManager.getSummary(room.id),
    players: [...room.players.values()].map((player) => ({
      name: player.name,
      side: player.side,
    })),
  }
}

function publishPublicRooms(): void {
  io.emit('room:list:update', { rooms: roomManager.listPublicRooms() })
}

function publishRoom(roomId: string): void {
  io.to(roomId).emit('room:updated', roomSnapshot(roomId))
}

io.on('connection', (socket) => {
  socket.emit('server:ready', { socketId: socket.id })
  socket.emit('room:list:update', { rooms: roomManager.listPublicRooms() })

  socket.on('room:list', (acknowledge?: (response: unknown) => void) => {
    acknowledge?.({ ok: true, rooms: roomManager.listPublicRooms() })
  })

  socket.on(
    'room:create',
    (
      payload: { visibility?: unknown; playerName?: unknown } = {},
      acknowledge?: (response: unknown) => void,
    ) => {
      try {
        const previousRoom = roomManager.getRoomBySocket(socket.id)
        if (previousRoom) {
          pongEngine.stop(previousRoom.id)
          roomManager.leaveRoom(socket.id)
          socket.leave(previousRoom.id)
          publishRoom(previousRoom.id)
        }
        const visibility = payload.visibility === 'private' ? 'private' : 'public'
        const result = roomManager.createRoom(socket.id, visibility, payload.playerName)
        socket.join(result.room.id)
        acknowledge?.({ ok: true, ...result })
        socket.emit('room:joined', { ...result })
        publishRoom(result.room.id)
        publishPublicRooms()
      } catch {
        acknowledge?.({ ok: false, error: 'ROOM_CREATE_FAILED' })
      }
    },
  )

  socket.on(
    'room:join',
    (
      payload: { code?: unknown; playerName?: unknown } = {},
      acknowledge?: (response: unknown) => void,
    ) => {
      try {
        const previousRoom = roomManager.getRoomBySocket(socket.id)
        if (previousRoom) {
          pongEngine.stop(previousRoom.id)
          roomManager.leaveRoom(socket.id)
          socket.leave(previousRoom.id)
          publishRoom(previousRoom.id)
        }
        const result = roomManager.joinRoom(socket.id, payload.code, payload.playerName)
        socket.join(result.room.id)
        if (result.room.currentPlayers === 2) {
          const room = roomManager.getRoomById(result.room.id)
          if (room) pongEngine.start(room)
        }
        acknowledge?.({ ok: true, ...result })
        socket.emit('room:joined', { ...result })
        publishRoom(result.room.id)
        publishPublicRooms()
      } catch (error) {
        const code = error instanceof Error ? error.message : 'ROOM_JOIN_FAILED'
        acknowledge?.({ ok: false, error: code })
      }
    },
  )

  socket.on('room:leave', () => {
    const currentRoom = roomManager.getRoomBySocket(socket.id)
    if (currentRoom) pongEngine.stop(currentRoom.id)
    const room = roomManager.leaveRoom(socket.id)
    if (!room) return
    socket.leave(room.id)
    publishRoom(room.id)
    publishPublicRooms()
  })

  socket.on('pong:ready', () => {
    const room = roomManager.getRoomBySocket(socket.id)
    const player = room?.players.get(socket.id)
    if (!room || !player || room.status !== 'playing') return
    pongEngine.setReady(room.id, player)
  })

  socket.on('pong:input', (payload: { direction?: unknown } = {}) => {
    const room = roomManager.getRoomBySocket(socket.id)
    const player = room?.players.get(socket.id)
    if (!room || !player || room.status !== 'playing') return
    const direction = payload.direction === -1 || payload.direction === 1 ? payload.direction : 0
    pongEngine.setInput(room.id, player, direction)
  })

  socket.on('disconnect', () => {
    const currentRoom = roomManager.getRoomBySocket(socket.id)
    if (currentRoom) pongEngine.stop(currentRoom.id)
    const room = roomManager.leaveRoom(socket.id)
    if (!room) return
    publishRoom(room.id)
    publishPublicRooms()
  })
})

async function start(): Promise<void> {
  await connectDatabase()
  httpServer.listen(port, () => {
    console.info(`[retro-arcade-api] listening on http://localhost:${port}`)
  })
}

void start()

async function shutdown(): Promise<void> {
  io.close()
  httpServer.close()
  await prisma.$disconnect()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
