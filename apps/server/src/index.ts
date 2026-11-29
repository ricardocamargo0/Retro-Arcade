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
io.on('connection', (socket) => {
  socket.emit('server:ready', { socketId: socket.id })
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
