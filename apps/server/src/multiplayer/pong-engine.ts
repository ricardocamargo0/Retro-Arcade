import type { Server } from 'socket.io'
import type { ManagedRoom, RoomPlayer } from './room-manager.js'

const WIDTH = 420
const HEIGHT = 800
const PADDLE_WIDTH = 92
const PADDLE_HEIGHT = 12
const PADDLE_SPEED = 7
const BALL_RADIUS = 8
const WIN_SCORE = 7

export type PongSnapshot = {
  ballX: number
  ballY: number
  topX: number
  bottomX: number
  score: { top: number; bottom: number }
  status: 'waiting' | 'playing' | 'over'
  winner: 'top' | 'bottom' | null
}

type Side = 'top' | 'bottom'
type ActiveMatch = {
  state: PongSnapshot
  inputs: Map<Side, -1 | 0 | 1>
  velocity: { x: number; y: number }
  timer: NodeJS.Timeout | null
  ready: Set<Side>
  rematchVotes: Set<Side>
  startedAt: Date
}

function initialState(): PongSnapshot {
  return {
    ballX: WIDTH / 2,
    ballY: HEIGHT / 2,
    topX: WIDTH / 2 - PADDLE_WIDTH / 2,
    bottomX: WIDTH / 2 - PADDLE_WIDTH / 2,
    score: { top: 0, bottom: 0 },
    status: 'waiting',
    winner: null,
  }
}

export type MatchFinishedHandler = (roomId: string, snapshot: PongSnapshot, startedAt: Date) => void

export class PongEngine {
  private readonly matches = new Map<string, ActiveMatch>()

  constructor(
    private readonly io: Server,
    private readonly onMatchFinished?: MatchFinishedHandler,
  ) {}

  start(room: ManagedRoom): void {
    if (room.players.size !== 2) return
    this.stop(room.id)
    const state = initialState()
    const velocity = { x: Math.random() * 4 - 2, y: Math.random() > 0.5 ? 5 : -5 }
    const match: ActiveMatch = {
      state,
      inputs: new Map<Side, -1 | 0 | 1>([
        ['top', 0],
        ['bottom', 0],
      ]),
      velocity,
      timer: null,
      ready: new Set(),
      rematchVotes: new Set(),
      startedAt: new Date(),
    }
    this.matches.set(room.id, match)
    this.io.to(room.id).emit('pong:state', state)
  }

  setReady(roomId: string, player: RoomPlayer): void {
    const match = this.matches.get(roomId)
    if (!match || match.state.status !== 'waiting') return
    match.ready.add(player.side === 'left' ? 'top' : 'bottom')
    if (match.ready.size === 2) {
      match.state.status = 'playing'
      match.timer = setInterval(() => this.tick(roomId), 1000 / 60)
    }
    this.io.to(roomId).emit('pong:state', { ...match.state, score: { ...match.state.score } })
  }

  requestRematch(roomId: string, player: RoomPlayer): void {
    const match = this.matches.get(roomId)
    if (!match || match.state.status !== 'over') return

    const side = player.side === 'left' ? 'top' : 'bottom'
    match.rematchVotes.add(side)
    this.io.to(roomId).emit('pong:rematch:update', {
      readySides: [...match.rematchVotes],
      required: 2,
    })

    if (match.rematchVotes.size !== 2) return

    match.state = initialState()
    match.velocity.x = Math.random() * 4 - 2
    match.velocity.y = Math.random() > 0.5 ? 5 : -5
    match.inputs.set('top', 0)
    match.inputs.set('bottom', 0)
    match.ready.clear()
    match.rematchVotes.clear()
    match.startedAt = new Date()
    match.state.status = 'playing'
    match.timer = setInterval(() => this.tick(roomId), 1000 / 60)
    this.io.to(roomId).emit('pong:state', match.state)
    this.io.to(roomId).emit('pong:rematch:update', { readySides: [], required: 2 })
  }
  setInput(roomId: string, player: RoomPlayer, direction: -1 | 0 | 1): void {
    const match = this.matches.get(roomId)
    if (!match || match.state.status !== 'playing') return
    match.inputs.set(player.side === 'left' ? 'top' : 'bottom', direction)
  }

  stop(roomId: string): void {
    const match = this.matches.get(roomId)
    if (!match) return
    if (match.timer) clearInterval(match.timer)
    this.matches.delete(roomId)
  }

  private tick(roomId: string): void {
    const match = this.matches.get(roomId)
    if (!match || match.state.status !== 'playing') return
    const { state, inputs, velocity } = match
    state.topX = Math.max(
      0,
      Math.min(WIDTH - PADDLE_WIDTH, state.topX + inputs.get('top')! * PADDLE_SPEED),
    )
    state.bottomX = Math.max(
      0,
      Math.min(WIDTH - PADDLE_WIDTH, state.bottomX + inputs.get('bottom')! * PADDLE_SPEED),
    )
    state.ballX += velocity.x
    state.ballY += velocity.y

    if (state.ballX <= BALL_RADIUS || state.ballX >= WIDTH - BALL_RADIUS) {
      velocity.x *= -1
      state.ballX = Math.max(BALL_RADIUS, Math.min(WIDTH - BALL_RADIUS, state.ballX))
    }

    if (
      velocity.y < 0 &&
      state.ballY - BALL_RADIUS <= 34 &&
      state.ballY + BALL_RADIUS >= 22 &&
      state.ballX >= state.topX - BALL_RADIUS &&
      state.ballX <= state.topX + PADDLE_WIDTH + BALL_RADIUS
    ) {
      velocity.y = Math.abs(velocity.y) * 1.035
      velocity.x += (state.ballX - (state.topX + PADDLE_WIDTH / 2)) * 0.08
      state.ballY = 34 + BALL_RADIUS
    }

    if (
      velocity.y > 0 &&
      state.ballY + BALL_RADIUS >= HEIGHT - 34 &&
      state.ballY - BALL_RADIUS <= HEIGHT - 22 &&
      state.ballX >= state.bottomX - BALL_RADIUS &&
      state.ballX <= state.bottomX + PADDLE_WIDTH + BALL_RADIUS
    ) {
      velocity.y = -Math.abs(velocity.y) * 1.035
      velocity.x += (state.ballX - (state.bottomX + PADDLE_WIDTH / 2)) * 0.08
      state.ballY = HEIGHT - 34 - BALL_RADIUS
    }

    if (state.ballY < -BALL_RADIUS) {
      state.score.bottom += 1
      this.resetBall(state, velocity, 1)
    } else if (state.ballY > HEIGHT + BALL_RADIUS) {
      state.score.top += 1
      this.resetBall(state, velocity, -1)
    }

    if (state.score.top >= WIN_SCORE || state.score.bottom >= WIN_SCORE) {
      state.status = 'over'
      state.winner = state.score.top >= WIN_SCORE ? 'top' : 'bottom'
      if (match.timer) clearInterval(match.timer)
    }
    const snapshot = { ...state, score: { ...state.score } }
    const roomChannel = this.io.to(roomId)
    if (state.status === 'over') {
      roomChannel.emit('pong:state', snapshot)
      this.onMatchFinished?.(roomId, snapshot, match.startedAt)
    } else {
      roomChannel.volatile.emit('pong:state', snapshot)
    }
  }

  private resetBall(
    state: PongSnapshot,
    velocity: { x: number; y: number },
    direction: -1 | 1,
  ): void {
    state.ballX = WIDTH / 2
    state.ballY = HEIGHT / 2
    velocity.x = Math.random() * 4 - 2
    velocity.y = 5 * direction
  }
}
