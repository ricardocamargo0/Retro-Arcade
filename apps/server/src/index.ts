/**
 * RESPONSABILIDADE: Inicialização do backend. Configura Express, HTTP, Socket.IO, segurança, rotas e eventos de sala/partida.
 */

import './lib/env.js'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { createServer } from 'node:http'
import { createHmac } from 'node:crypto'
import { Server } from 'socket.io'
import authRoutes from './routes/auth.js'
import scoreRoutes from './routes/scores.js'
import matchRoutes from './routes/matches.js'
import friendRoutes from './routes/friends.js'
import { connectDatabase, databaseStatus, prisma } from './lib/prisma.js'
import { roomManager } from './multiplayer/room-manager.js'
import { SESSION_COOKIE, readSessionToken, readSocketToken } from './lib/session.js'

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

// Camada HTTP: cabeçalhos seguros, CORS, limite de JSON e cookies são configurados antes das rotas.
// Middlewares HTTP aplicados antes das rotas: cabeçalhos, CORS, JSON e cookies.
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

app.get('/api/multiplayer/ice-servers', (_request, response) => {
  response.set('Cache-Control', 'no-store')
  const iceServers: Array<Record<string, unknown>> = [{ urls: 'stun:stun.l.google.com:19302' }]
  const turnUrls = (process.env.TURN_URLS ?? '')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean)
  const sharedSecret = process.env.TURN_SHARED_SECRET
  if (turnUrls.length && sharedSecret) {
    const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60
    const username = `${expiresAt}:retro-arcade`
    const credential = createHmac('sha1', sharedSecret).update(username).digest('base64')
    iceServers.push({ urls: turnUrls, username, credential })
  }
  response.json({ iceServers })
})
app.use('/api/auth', authRoutes)
// Match-specific leaderboard routes must run before the generic /leaderboards/:game route.
app.use('/api', matchRoutes)
app.use('/api', scoreRoutes)
app.use('/api', friendRoutes)

// Socket.IO é usado para presença, salas e sinalização; o estado do jogo P2P não passa por aqui.
// Socket.IO coordena salas e sinalização; os pacotes frequentes do jogo seguem por WebRTC.
const io = new Server(httpServer, { cors: corsOptions })
io.use((socket, next) => {
  const socketToken = socket.handshake.auth?.token
  if (typeof socketToken === 'string') {
    const userId = readSocketToken(socketToken)
    if (userId) socket.data.userId = userId
  }

  const cookieHeader = socket.handshake.headers.cookie
  const sessionCookie = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(SESSION_COOKIE + '='))
  if (!socket.data.userId && sessionCookie) {
    try {
      const token = decodeURIComponent(sessionCookie.slice(SESSION_COOKIE.length + 1))
      const userId = readSessionToken(token)
      if (userId) socket.data.userId = userId
    } catch {
      // Conex�es com cookie inv�lido continuam como visitantes.
    }
  }
  next()
})
type PongSnapshot = {
  score: { top: number; bottom: number }
  status: 'over'
  winner: 'top' | 'bottom'
}

const matchReady = new Map<string, Set<string>>()
const rematchVotes = new Map<string, Set<string>>()
const matchStartedAt = new Map<string, Date>()
const matchResults = new Map<string, Map<string, PongSnapshot>>()
const savedMatches = new Set<string>()
const savingMatches = new Set<string>()

// Reap abandoned rooms so stale sockets cannot reserve lobby capacity indefinitely.
const roomCleanupTimer = setInterval(() => {
  const expiredRoomIds = roomManager.cleanupExpiredRooms()
  for (const roomId of expiredRoomIds) {
    matchReady.delete(roomId)
    rematchVotes.delete(roomId)
    matchStartedAt.delete(roomId)
    matchResults.delete(roomId)
    savedMatches.delete(roomId)
    savingMatches.delete(roomId)
    io.to(roomId).emit('peer:disconnected')
    io.in(roomId).socketsLeave(roomId)
  }
  if (expiredRoomIds.length > 0) publishPublicRooms()
}, 60_000)
roomCleanupTimer.unref()

// Persiste apenas após receber relatórios finais iguais dos dois clientes (ver evento pong:result).
// Persiste o resultado depois da conferência dos relatórios enviados pelos dois participantes.
async function persistPongResult(roomId: string, snapshot: PongSnapshot): Promise<void> {
  if (savedMatches.has(roomId) || savingMatches.has(roomId)) return
  const room = roomManager.getRoomById(roomId)
  if (!room) return
  const participants = [...room.players.values()]
  const authenticatedPlayers = participants.filter((player) => player.userId)
  if (authenticatedPlayers.length === 0) {
    savedMatches.add(roomId)
    io.to(roomId).emit('pong:match:save-skipped')
    return
  }
  if (databaseStatus !== 'connected') {
    io.to(roomId).emit('pong:match:save-error')
    return
  }

  const startedAt = matchStartedAt.get(roomId) ?? new Date()
  savingMatches.add(roomId)
  try {
    const game = await prisma.game.findUnique({ where: { slug: 'pong' }, select: { id: true } })
    if (!game) throw new Error('Jogo Pong não cadastrado no banco.')
    const savedMatch = await prisma.match.create({
      data: {
        gameId: game.id,
        status: 'finished',
        startedAt,
        endedAt: new Date(),
        players: {
          create: participants.map((player) => {
            const playerSide = player.side === 'left' ? 'top' : 'bottom'
            const opponentSide = playerSide === 'top' ? 'bottom' : 'top'
            const margin = Math.abs(snapshot.score[playerSide] - snapshot.score[opponentSide])
            return {
              userId: player.userId ?? null,
              guestName: player.userId ? null : player.name,
              score: snapshot.winner === playerSide ? margin : -margin,
              isWinner: snapshot.winner === playerSide,
            }
          }),
        },
      },
      select: { id: true },
    })
    console.info('[multiplayer/match-save] Resultado P2P registrado:', savedMatch.id)
    savedMatches.add(roomId)
    io.to(roomId).emit('pong:match:saved')
  } catch (error) {
    console.error('[multiplayer/match-save] Falha ao registrar resultado P2P:', error)
    io.to(roomId).emit('pong:match:save-error')
  } finally {
    savingMatches.delete(roomId)
  }
}
function roomSnapshot(roomId: string) {
  const room = roomManager.getRoomById(roomId)
  if (!room) return { room: null, players: [] }
  return {
    room: roomManager.getSummary(room.id),
    players: [...room.players.values()].map((player) => ({
      socketId: player.socketId,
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

// A partir daqui são tratados os eventos em tempo real enviados por cada navegador conectado.
// Eventos em tempo real de cada navegador conectado: salas, convites e partidas.
io.on('connection', (socket) => {
  if (socket.data.userId) socket.join('user:' + socket.data.userId)
  socket.emit('server:ready', { socketId: socket.id })
  socket.emit('room:list:update', { rooms: roomManager.listPublicRooms() })

  socket.on('room:list', (acknowledge?: (response: unknown) => void) => {
    acknowledge?.({ ok: true, rooms: roomManager.listPublicRooms() })
  })

  socket.on(
    'friend:invite',
    async (payload: { friendId?: unknown } = {}, acknowledge?: (response: unknown) => void) => {
      const userId = socket.data.userId as string | undefined
      const friendId = typeof payload.friendId === 'string' ? payload.friendId : ''
      const room = roomManager.getRoomBySocket(socket.id)
      if (!userId || !friendId || friendId === userId || !room) {
        acknowledge?.({ ok: false, error: 'INVITE_NOT_ALLOWED' })
        return
      }
      try {
        const friendship = await prisma.friendship.findFirst({
          where: {
            status: 'ACCEPTED',
            OR: [
              { requesterId: userId, addresseeId: friendId },
              { requesterId: friendId, addresseeId: userId },
            ],
          },
          include: {
            requester: { select: { displayName: true } },
            addressee: { select: { displayName: true } },
          },
        })
        if (!friendship) {
          acknowledge?.({ ok: false, error: 'NOT_FRIENDS' })
          return
        }
        const senderName =
          friendship.requesterId === userId
            ? friendship.requester.displayName
            : friendship.addressee.displayName
        const targets = await io.in('user:' + friendId).fetchSockets()
        if (!targets.length) {
          acknowledge?.({ ok: false, error: 'FRIEND_OFFLINE' })
          return
        }
        io.to('user:' + friendId).emit('friend:invite', {
          senderId: userId,
          senderName,
          roomCode: room.code,
          game: 'pong',
        })
        acknowledge?.({ ok: true })
      } catch (error) {
        console.error('[friends/invite]', error)
        acknowledge?.({ ok: false, error: 'INVITE_FAILED' })
      }
    },
  )

  socket.on(
    'room:create',
    (
      payload: { visibility?: unknown; playerName?: unknown } = {},
      acknowledge?: (response: unknown) => void,
    ) => {
      try {
        const previousRoom = roomManager.getRoomBySocket(socket.id)
        if (previousRoom) {
          matchReady.delete(previousRoom.id)
          rematchVotes.delete(previousRoom.id)
          matchStartedAt.delete(previousRoom.id)
          matchResults.delete(previousRoom.id)
          savedMatches.delete(previousRoom.id)
          socket.to(previousRoom.id).emit('peer:disconnected')
          roomManager.leaveRoom(socket.id)
          socket.leave(previousRoom.id)
          publishRoom(previousRoom.id)
        }
        const visibility = payload.visibility === 'private' ? 'private' : 'public'
        const result = roomManager.createRoom(
          socket.id,
          visibility,
          payload.playerName,
          socket.data.userId as string | undefined,
        )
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
          matchReady.delete(previousRoom.id)
          rematchVotes.delete(previousRoom.id)
          matchStartedAt.delete(previousRoom.id)
          matchResults.delete(previousRoom.id)
          savedMatches.delete(previousRoom.id)
          socket.to(previousRoom.id).emit('peer:disconnected')
          roomManager.leaveRoom(socket.id)
          socket.leave(previousRoom.id)
          publishRoom(previousRoom.id)
        }
        const result = roomManager.joinRoom(
          socket.id,
          payload.code,
          payload.playerName,
          socket.data.userId as string | undefined,
        )
        socket.join(result.room.id)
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
    const room = roomManager.leaveRoom(socket.id)
    if (!room) return
    matchReady.delete(room.id)
    rematchVotes.delete(room.id)
    matchStartedAt.delete(room.id)
    matchResults.delete(room.id)
    savedMatches.delete(room.id)
    socket.to(room.id).emit('peer:disconnected')
    socket.leave(room.id)
    publishRoom(room.id)
    publishPublicRooms()
  })

  socket.on('peer:signal', (signal: unknown) => {
    const room = roomManager.getRoomBySocket(socket.id)
    if (!room || room.players.size !== 2) return
    try {
      if (JSON.stringify(signal).length > 16_000) return
    } catch {
      return
    }
    socket.to(room.id).emit('peer:signal', { from: socket.id, signal })
  })

  socket.on('pong:ready', () => {
    const room = roomManager.getRoomBySocket(socket.id)
    if (!room || room.players.size !== 2) return
    const ready = matchReady.get(room.id) ?? new Set<string>()
    ready.add(socket.id)
    matchReady.set(room.id, ready)
    if (ready.size === 2) {
      matchReady.delete(room.id)
      matchStartedAt.set(room.id, new Date())
      matchResults.delete(room.id)
      savedMatches.delete(room.id)
      io.to(room.id).emit('pong:start')
    }
  })

  socket.on('pong:rematch', () => {
    const room = roomManager.getRoomBySocket(socket.id)
    if (!room || room.players.size !== 2) return
    const votes = rematchVotes.get(room.id) ?? new Set<string>()
    votes.add(socket.id)
    rematchVotes.set(room.id, votes)
    io.to(room.id).emit('pong:rematch:update', {
      readySides: [...votes].map((id) =>
        room.players.get(id)?.side === 'left' ? 'top' : 'bottom',
      ),
      required: 2,
    })
    if (votes.size !== 2) return
    rematchVotes.delete(room.id)
    matchStartedAt.set(room.id, new Date())
    matchResults.delete(room.id)
    savedMatches.delete(room.id)
    io.to(room.id).emit('pong:rematch:start')
    io.to(room.id).emit('pong:rematch:update', { readySides: [], required: 2 })
  })

  socket.on('pong:exit', () => {
    const room = roomManager.getRoomBySocket(socket.id)
    if (!room) return
    matchReady.delete(room.id)
    rematchVotes.delete(room.id)
    socket.to(room.id).emit('pong:exit')
  })
  socket.on(
    'pong:result',
    async (payload: { score?: { top?: unknown; bottom?: unknown }; winner?: unknown } = {}) => {
      const room = roomManager.getRoomBySocket(socket.id)
      if (!room || room.players.size !== 2 || savedMatches.has(room.id)) return
      const top = payload.score?.top
      const bottom = payload.score?.bottom
      const winner = payload.winner
      if (
        !Number.isInteger(top) ||
        !Number.isInteger(bottom) ||
        (top as number) < 0 ||
        (bottom as number) < 0 ||
        (top as number) > 7 ||
        (bottom as number) > 7 ||
        Math.max(top as number, bottom as number) !== 7 ||
        Math.min(top as number, bottom as number) >= 7 ||
        winner !== ((top as number) > (bottom as number) ? 'top' : 'bottom')
      )
        return
      const result: PongSnapshot = {
        score: { top: top as number, bottom: bottom as number },
        status: 'over',
        winner: winner as 'top' | 'bottom',
      }
      const submissions = matchResults.get(room.id) ?? new Map<string, PongSnapshot>()
      submissions.set(socket.id, result)
      matchResults.set(room.id, submissions)
      if (submissions.size !== 2) {
        socket.emit('pong:result:pending')
        return
      }
      const reports = [...submissions.values()]
      if (
        reports[0].score.top !== reports[1].score.top ||
        reports[0].score.bottom !== reports[1].score.bottom ||
        reports[0].winner !== reports[1].winner
      ) {
        io.to(room.id).emit('pong:match:save-error')
        console.warn('[multiplayer/match-save] Resultados P2P divergentes; partida não registrada.')
        return
      }
      await persistPongResult(room.id, reports[0])
    },
  )

  socket.on('disconnect', () => {
    const room = roomManager.leaveRoom(socket.id)
    if (!room) return
    matchReady.delete(room.id)
    rematchVotes.delete(room.id)
    matchStartedAt.delete(room.id)
    matchResults.delete(room.id)
    savedMatches.delete(room.id)
    io.to(room.id).emit('peer:disconnected')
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
