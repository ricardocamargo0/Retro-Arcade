import { useCallback, useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'
import { PeerSession, type PeerMessage, type PeerSignal } from '../multiplayer/PeerSession'

const WIDTH = 420
const HEIGHT = 800
const PADDLE_WIDTH = 92
const PADDLE_HEIGHT = 12
const PADDLE_SPEED = 7
const BALL_RADIUS = 8
const WIN_SCORE = 7

type PeerStatus = 'connecting' | 'connected' | 'disconnected' | 'failed'

type PongSnapshot = {
  ballX: number
  ballY: number
  topX: number
  bottomX: number
  score: { top: number; bottom: number }
  status: 'waiting' | 'playing' | 'over'
  winner: 'top' | 'bottom' | null
}

type PongPeerMessage =
  | (PeerMessage & { type: 'input'; direction: -1 | 0 | 1 })
  | (PeerMessage & { type: 'snapshot'; snapshot: PongSnapshot })
  | (PeerMessage & { type: 'match:end'; snapshot: PongSnapshot })

function initialSnapshot(): PongSnapshot {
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

export function PongOnlineGame({
  socket,
  side,
  roomCode,
  onExit,
}: {
  socket: Socket
  side: 'left' | 'right'
  roomCode: string
  onExit: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const snapshotRef = useRef<PongSnapshot>(initialSnapshot())
  const sessionRef = useRef<PeerSession<PongPeerMessage> | null>(null)
  const pendingSignals = useRef<PeerSignal[]>([])
  const pendingStart = useRef(false)
  const animationRef = useRef(0)
  const lastFrameAt = useRef(0)
  const localDirection = useRef<-1 | 0 | 1>(0)
  const remoteDirection = useRef<-1 | 0 | 1>(0)
  const pressed = useRef(new Set<string>())
  const [snapshot, setSnapshot] = useState<PongSnapshot>(initialSnapshot())
  const [peerStatus, setPeerStatus] = useState<PeerStatus>('connecting')
  const [matchSaveStatus, setMatchSaveStatus] = useState<
    'saving' | 'saved' | 'error' | 'skipped' | null
  >(null)
  const [rematchRequested, setRematchRequested] = useState(false)
  const [rematchVotes, setRematchVotes] = useState(0)
  const mySide = side === 'left' ? 'top' : 'bottom'
  const isHost = side === 'left'

  const publishSnapshot = useCallback((next: PongSnapshot) => {
    snapshotRef.current = next
    setSnapshot(next)
  }, [])

  const startHostSimulation = useCallback(() => {
    if (!isHost || !sessionRef.current || animationRef.current) return
    pendingStart.current = false
    const state = initialSnapshot()
    state.status = 'playing'
    const velocity = { x: Math.random() * 4 - 2, y: Math.random() > 0.5 ? 5 : -5 }
    localDirection.current = 0
    remoteDirection.current = 0
    pressed.current.clear()
    publishSnapshot(state)
    setMatchSaveStatus(null)
    setRematchRequested(false)
    setRematchVotes(0)
    lastFrameAt.current = 0

    let frameCount = 0
    const tick = (timestamp: number) => {
      if (state.status !== 'playing') {
        animationRef.current = 0
        return
      }
      const deltaFrames = lastFrameAt.current
        ? Math.min((timestamp - lastFrameAt.current) / (1000 / 60), 2)
        : 1
      lastFrameAt.current = timestamp
      state.topX = Math.max(
        0,
        Math.min(
          WIDTH - PADDLE_WIDTH,
          state.topX + localDirection.current * PADDLE_SPEED * deltaFrames,
        ),
      )
      state.bottomX = Math.max(
        0,
        Math.min(
          WIDTH - PADDLE_WIDTH,
          state.bottomX + remoteDirection.current * PADDLE_SPEED * deltaFrames,
        ),
      )
      state.ballX += velocity.x * deltaFrames
      state.ballY += velocity.y * deltaFrames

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
        state.ballX = WIDTH / 2
        state.ballY = HEIGHT / 2
        velocity.x = Math.random() * 4 - 2
        velocity.y = 5
      } else if (state.ballY > HEIGHT + BALL_RADIUS) {
        state.score.top += 1
        state.ballX = WIDTH / 2
        state.ballY = HEIGHT / 2
        velocity.x = Math.random() * 4 - 2
        velocity.y = -5
      }

      frameCount += 1
      if (frameCount % 2 === 0) {
        sessionRef.current?.sendGame({
          type: 'snapshot',
          snapshot: { ...state, score: { ...state.score } },
        })
      }
      if (state.score.top >= WIN_SCORE || state.score.bottom >= WIN_SCORE) {
        state.status = 'over'
        state.winner = state.score.top >= WIN_SCORE ? 'top' : 'bottom'
        const finalState = { ...state, score: { ...state.score } }
        publishSnapshot(finalState)
        setMatchSaveStatus('saving')
        sessionRef.current?.sendControl({ type: 'match:end', snapshot: finalState })
        socket.emit('pong:result', { score: finalState.score, winner: finalState.winner })
        animationRef.current = 0
        return
      }
      if (frameCount % 2 === 0) publishSnapshot({ ...state, score: { ...state.score } })
      animationRef.current = requestAnimationFrame(tick)
    }
    animationRef.current = requestAnimationFrame(tick)
  }, [isHost, publishSnapshot, socket])

  useEffect(() => {
    let cancelled = false
    const handleMessage = (message: PongPeerMessage) => {
      if (message.type === 'input' && isHost) {
        remoteDirection.current = message.direction
      } else if (message.type === 'snapshot' && !isHost) {
        publishSnapshot(message.snapshot)
      } else if (message.type === 'match:end' && !isHost) {
        publishSnapshot(message.snapshot)
        setMatchSaveStatus('saving')
        socket.emit('pong:result', {
          score: message.snapshot.score,
          winner: message.snapshot.winner,
        })
      }
    }
    const handleSignal = (payload: { signal?: PeerSignal }) => {
      if (!payload.signal) return
      const session = sessionRef.current
      if (session) void session.handleSignal(payload.signal).catch(() => setPeerStatus('failed'))
      else pendingSignals.current.push(payload.signal)
    }
    const handleStart = () => {
      pendingStart.current = true
      if (isHost) {
        sessionRef.current?.start()
        if (sessionRef.current?.isConnected) startHostSimulation()
      }
    }
    const handleRematchStart = () => {
      pendingStart.current = true
      if (isHost && sessionRef.current?.isConnected) startHostSimulation()
      else if (!isHost) publishSnapshot(initialSnapshot())
    }
    const handleRematchUpdate = (payload: { readySides: Array<'top' | 'bottom'> }) => {
      setRematchVotes(payload.readySides.length)
      setRematchRequested(payload.readySides.includes(mySide))
    }
    const handleSaved = () => setMatchSaveStatus('saved')
    const handleSaveError = () => setMatchSaveStatus('error')
    const handleSaveSkipped = () => setMatchSaveStatus('skipped')
    const handlePeerDisconnected = () => setPeerStatus('disconnected')
    const handlePeerExit = () => onExit()

    socket.on('peer:signal', handleSignal)
    socket.on('peer:disconnected', handlePeerDisconnected)
    socket.on('pong:exit', handlePeerExit)
    socket.on('pong:start', handleStart)
    socket.on('pong:rematch:start', handleRematchStart)
    socket.on('pong:rematch:update', handleRematchUpdate)
    socket.on('pong:match:saved', handleSaved)
    socket.on('pong:match:save-error', handleSaveError)
    socket.on('pong:match:save-skipped', handleSaveSkipped)

    void PeerSession.create<PongPeerMessage>(socket, isHost, handleMessage, (status) => {
      if (cancelled) return
      setPeerStatus(status)
      if (status === 'connected' && pendingStart.current && isHost) startHostSimulation()
    })
      .then(async (session) => {
        if (cancelled) {
          session.close()
          return
        }
        sessionRef.current = session
        if (pendingStart.current && isHost) session.start()
        if (session.isConnected && pendingStart.current && isHost) startHostSimulation()
        const queued = pendingSignals.current.splice(0)
        for (const signal of queued) await session.handleSignal(signal)
      })
      .catch(() => setPeerStatus('failed'))

    socket.emit('pong:ready')
    return () => {
      cancelled = true
      socket.off('peer:signal', handleSignal)
      socket.off('peer:disconnected', handlePeerDisconnected)
      socket.off('pong:exit', handlePeerExit)
      socket.off('pong:start', handleStart)
      socket.off('pong:rematch:start', handleRematchStart)
      socket.off('pong:rematch:update', handleRematchUpdate)
      socket.off('pong:match:saved', handleSaved)
      socket.off('pong:match:save-error', handleSaveError)
      socket.off('pong:match:save-skipped', handleSaveSkipped)
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
      animationRef.current = 0
      sessionRef.current?.close()
      sessionRef.current = null
    }
    // peerStatus is intentionally read by the start event; the connection callback
    // also starts the host when the data channels become available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, isHost, mySide, publishSnapshot, startHostSimulation])

  const sendDirection = useCallback(
    (direction: -1 | 0 | 1) => {
      if (isHost) localDirection.current = direction
      else sessionRef.current?.sendGame({ type: 'input', direction })
    },
    [isHost],
  )

  const exitMatch = () => {
    socket.emit('pong:exit')
    onExit()
  }

  useEffect(() => {
    const sendPressed = () => {
      const left = pressed.current.has('a') || pressed.current.has('arrowleft')
      const right = pressed.current.has('d') || pressed.current.has('arrowright')
      sendDirection(left === right ? 0 : left ? -1 : 1)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (!['a', 'd', 'arrowleft', 'arrowright'].includes(key)) return
      event.preventDefault()
      pressed.current.add(key)
      sendPressed()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (!['a', 'd', 'arrowleft', 'arrowright'].includes(key)) return
      pressed.current.delete(key)
      sendPressed()
    }
    const onBlur = () => {
      pressed.current.clear()
      sendDirection(0)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      pressed.current.clear()
      sendDirection(0)
    }
  }, [sendDirection])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    let frame = 0
    const draw = () => {
      const state = snapshotRef.current
      context.clearRect(0, 0, WIDTH, HEIGHT)
      context.fillStyle = '#0b0d17'
      context.fillRect(0, 0, WIDTH, HEIGHT)
      context.strokeStyle = '#30354b'
      context.setLineDash([10, 12])
      context.lineWidth = 2
      context.beginPath()
      context.moveTo(0, HEIGHT / 2)
      context.lineTo(WIDTH, HEIGHT / 2)
      context.stroke()
      context.setLineDash([])
      context.shadowBlur = 18
      context.shadowColor = '#c7ff48'
      context.fillStyle = '#c7ff48'
      context.fillRect(state.topX, 22, PADDLE_WIDTH, PADDLE_HEIGHT)
      context.shadowColor = '#50eaff'
      context.fillStyle = '#50eaff'
      context.fillRect(state.bottomX, HEIGHT - 34, PADDLE_WIDTH, PADDLE_HEIGHT)
      context.shadowColor = '#fff'
      context.fillStyle = '#fff'
      context.beginPath()
      context.arc(state.ballX, state.ballY, BALL_RADIUS, 0, Math.PI * 2)
      context.fill()
      context.shadowBlur = 0
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])

  const myScore = snapshot.score[mySide]
  const opponentScore = snapshot.score[mySide === 'top' ? 'bottom' : 'top']
  const won = snapshot.winner === mySide
  const setTouchDirection = (direction: -1 | 1 | 0) => {
    if (direction === 0) pressed.current.clear()
    else {
      pressed.current.delete(direction === -1 ? 'd' : 'a')
      pressed.current.add(direction === -1 ? 'a' : 'd')
    }
    sendDirection(direction)
  }

  return (
    <div className="arcade-game pong-game pong-online-game pong-vertical">
      <div className="game-toolbar">
        <div>
          <span className="eyebrow">MULTIPLAYER P2P / SALA {roomCode}</span>
          <h2>
            Pong <small>ONLINE VERTICAL</small>
          </h2>
        </div>
        <div className="pong-score">
          <span>
            VOCÊ <b>{myScore}</b>
          </span>
          <i>:</i>
          <span>
            ADVERSÁRIO <b>{opponentScore}</b>
          </span>
        </div>
      </div>
      <div className="pong-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Partida vertical de Pong online"
        />
        {snapshot.status !== 'playing' && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">
                {snapshot.status === 'over' ? 'FIM DA PARTIDA' : 'CONEXÃO DIRETA'}
              </span>
              <h3>
                {snapshot.status === 'over'
                  ? won
                    ? 'VOCÊ VENCEU!'
                    : 'VOCÊ PERDEU!'
                  : peerStatus === 'connected'
                    ? 'Aguardando início...'
                    : 'Conectando jogadores...'}
              </h3>
              <p>
                {snapshot.status === 'over'
                  ? rematchRequested
                    ? 'Você pediu revanche. Aguardando o adversário (' + rematchVotes + '/2).'
                    : 'Primeiro a marcar 7 pontos vence. Quer jogar outra partida?'
                  : peerStatus === 'failed'
                    ? 'Não foi possível estabelecer a conexão direta. Verifique a rede ou configure um servidor TURN.'
                    : peerStatus === 'connected'
                      ? 'Conexão direta estabelecida. A partida começará quando os dois estiverem prontos.'
                      : 'Negociando uma conexão direta entre os navegadores.'}
              </p>
              {snapshot.status === 'over' && matchSaveStatus && (
                <p className="pong-save-status" role="status">
                  {matchSaveStatus === 'saving'
                    ? 'Aguardando confirmação dos dois jogadores e registro no ranking...'
                    : matchSaveStatus === 'saved'
                      ? 'Resultado confirmado e salvo no ranking!'
                      : matchSaveStatus === 'skipped'
                        ? 'Resultado não registrado: é necessário pelo menos um jogador conectado à conta.'
                        : 'Os resultados não coincidiram ou não foi possível salvar a partida.'}
                </p>
              )}
              {snapshot.status === 'over' && (
                <button
                  className="button-primary"
                  onClick={() => socket.emit('pong:rematch')}
                  disabled={rematchRequested}
                >
                  {rematchRequested ? 'Aguardando adversário...' : 'Jogar novamente'}
                </button>
              )}
              <button className="button-secondary" onClick={exitMatch}>
                Voltar à sala
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="pong-touch-controls" aria-label="Controles de movimento">
        <button
          onPointerDown={() => setTouchDirection(-1)}
          onPointerUp={() => setTouchDirection(0)}
          onPointerLeave={() => setTouchDirection(0)}
          onPointerCancel={() => setTouchDirection(0)}
          aria-label="Mover para a esquerda"
        >
          ◀
        </button>
        <button
          onPointerDown={() => setTouchDirection(1)}
          onPointerUp={() => setTouchDirection(0)}
          onPointerLeave={() => setTouchDirection(0)}
          onPointerCancel={() => setTouchDirection(0)}
          aria-label="Mover para a direita"
        >
          ▶
        </button>
      </div>
      <div className="pong-controls">
        <div>
          <b className={mySide === 'top' ? 'lime-text' : 'cyan-text'}>
            {mySide === 'top' ? 'P1 / TOPO' : 'P2 / BASE'}
          </b>
          <span> A / D ou ← / →</span>
        </div>
        <div className="control-actions">
          <button onClick={exitMatch}>← Voltar à sala</button>
        </div>
      </div>
      <p className="pong-note">
        Jogo e comandos transmitidos diretamente entre os dois navegadores via WebRTC.
      </p>
    </div>
  )
}
