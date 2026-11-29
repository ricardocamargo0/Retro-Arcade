import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'

const WIDTH = 420
const HEIGHT = 800
const PADDLE_WIDTH = 92
const PADDLE_HEIGHT = 12
const PADDLE_SPEED = 7

type PongSnapshot = {
  ballX: number
  ballY: number
  topX: number
  bottomX: number
  score: { top: number; bottom: number }
  status: 'waiting' | 'playing' | 'over'
  winner: 'top' | 'bottom' | null
}

type RematchUpdate = { readySides: Array<'top' | 'bottom'> }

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
  const snapshotRef = useRef<PongSnapshot | null>(null)
  const authoritativePaddleX = useRef<number | null>(null)
  const renderedPaddleX = useRef<number | null>(null)
  const previousFrameAt = useRef(0)
  const localDirection = useRef<-1 | 0 | 1>(0)
  const pressed = useRef(new Set<string>())
  const [snapshot, setSnapshot] = useState<PongSnapshot | null>(null)
  const [matchSaveStatus, setMatchSaveStatus] = useState<
    'saving' | 'saved' | 'error' | 'skipped' | null
  >(null)
  const [rematchRequested, setRematchRequested] = useState(false)
  const [rematchVotes, setRematchVotes] = useState(0)
  const mySide = side === 'left' ? 'top' : 'bottom'

  useEffect(() => {
    const update = (next: PongSnapshot) => {
      const previous = snapshotRef.current
      snapshotRef.current = next
      authoritativePaddleX.current = mySide === 'top' ? next.topX : next.bottomX
      if (renderedPaddleX.current === null) renderedPaddleX.current = authoritativePaddleX.current
      if (next.status !== 'playing') {
        localDirection.current = 0
        pressed.current.clear()
      }
      if (
        !previous ||
        previous.status !== next.status ||
        previous.score.top !== next.score.top ||
        previous.score.bottom !== next.score.bottom ||
        previous.winner !== next.winner
      ) {
        setSnapshot(next)
      }
      if (next.status === 'over' && previous?.status !== 'over') {
        setMatchSaveStatus('saving')
      }
      if (next.status === 'playing') {
        setMatchSaveStatus(null)
        setRematchRequested(false)
        setRematchVotes(0)
      }
    }
    const updateRematch = (payload: RematchUpdate) => {
      setRematchVotes(payload.readySides.length)
      setRematchRequested(payload.readySides.includes(mySide))
    }
    const markSaved = () => setMatchSaveStatus('saved')
    const markSaveError = () => setMatchSaveStatus('error')
    const markSaveSkipped = () => setMatchSaveStatus('skipped')
    socket.on('pong:state', update)
    socket.on('pong:rematch:update', updateRematch)
    socket.on('pong:match:saved', markSaved)
    socket.on('pong:match:save-error', markSaveError)
    socket.on('pong:match:save-skipped', markSaveSkipped)
    socket.emit('pong:ready')
    return () => {
      socket.off('pong:state', update)
      socket.off('pong:rematch:update', updateRematch)
      socket.off('pong:match:saved', markSaved)
      socket.off('pong:match:save-error', markSaveError)
      socket.off('pong:match:save-skipped', markSaveSkipped)
      socket.emit('pong:input', { direction: 0 })
    }
  }, [socket, mySide])

  useEffect(() => {
    const sendInput = () => {
      const left = pressed.current.has('a') || pressed.current.has('arrowleft')
      const right = pressed.current.has('d') || pressed.current.has('arrowright')
      const direction = left === right ? 0 : left ? -1 : 1
      localDirection.current = direction
      socket.emit('pong:input', { direction })
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (!['a', 'd', 'arrowleft', 'arrowright'].includes(key)) return
      event.preventDefault()
      pressed.current.add(key)
      sendInput()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (!['a', 'd', 'arrowleft', 'arrowright'].includes(key)) return
      pressed.current.delete(key)
      sendInput()
    }
    const onBlur = () => {
      pressed.current.clear()
      localDirection.current = 0
      socket.emit('pong:input', { direction: 0 })
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      pressed.current.clear()
      localDirection.current = 0
      socket.emit('pong:input', { direction: 0 })
    }
  }, [socket])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    let frame = 0
    const draw = (frameAt: number) => {
      const state = snapshotRef.current
      const deltaFrames = previousFrameAt.current
        ? Math.min((frameAt - previousFrameAt.current) / (1000 / 60), 2)
        : 1
      previousFrameAt.current = frameAt

      const serverPaddleX = authoritativePaddleX.current
      if (serverPaddleX !== null) {
        const currentX = renderedPaddleX.current ?? serverPaddleX
        const error = serverPaddleX - currentX
        const correction = localDirection.current === 0 ? 0.28 : 0.12
        const nextX =
          currentX + localDirection.current * PADDLE_SPEED * deltaFrames + error * correction
        renderedPaddleX.current = Math.max(0, Math.min(WIDTH - PADDLE_WIDTH, nextX))
      }
      const predictedX = renderedPaddleX.current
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
      if (state) {
        context.shadowBlur = 18
        context.shadowColor = '#c7ff48'
        context.fillStyle = '#c7ff48'
        context.fillRect(
          mySide === 'top' ? (predictedX ?? state.topX) : state.topX,
          22,
          PADDLE_WIDTH,
          PADDLE_HEIGHT,
        )
        context.shadowColor = '#50eaff'
        context.fillStyle = '#50eaff'
        context.fillRect(
          mySide === 'bottom' ? (predictedX ?? state.bottomX) : state.bottomX,
          HEIGHT - 34,
          PADDLE_WIDTH,
          PADDLE_HEIGHT,
        )
        context.shadowColor = '#fff'
        context.fillStyle = '#fff'
        context.beginPath()
        context.arc(state.ballX, state.ballY, 8, 0, Math.PI * 2)
        context.fill()
        context.shadowBlur = 0
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      previousFrameAt.current = 0
    }
  }, [mySide])

  const myScore = snapshot?.score[mySide] ?? 0
  const opponentScore = snapshot?.score[mySide === 'top' ? 'bottom' : 'top'] ?? 0
  const won = snapshot?.winner === mySide
  const setTouchDirection = (direction: -1 | 1 | 0) => {
    localDirection.current = direction
    if (direction === 0) pressed.current.clear()
    else {
      pressed.current.delete(direction === -1 ? 'd' : 'a')
      pressed.current.add(direction === -1 ? 'a' : 'd')
    }
    socket.emit('pong:input', { direction })
  }

  return (
    <div className="arcade-game pong-game pong-online-game pong-vertical">
      <div className="game-toolbar">
        <div>
          <span className="eyebrow">MULTIPLAYER / SALA {roomCode}</span>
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
        {(!snapshot || snapshot.status !== 'playing') && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">
                {snapshot?.status === 'over' ? 'FIM DA PARTIDA' : 'AGUARDANDO JOGADORES'}
              </span>
              <h3>
                {snapshot?.status === 'over'
                  ? won
                    ? 'VOCÊ VENCEU!'
                    : 'VOCÊ PERDEU!'
                  : 'Aguardando o adversário...'}
              </h3>
              <p>
                {snapshot?.status === 'over'
                  ? rematchRequested
                    ? 'Você pediu revanche. Aguardando o adversário (' + rematchVotes + '/2).'
                    : 'Primeiro a marcar 7 pontos vence. Quer jogar outra partida?'
                  : 'A partida começa quando os dois jogadores estiverem prontos.'}
              </p>
              {snapshot?.status === 'over' && matchSaveStatus && (
                <p className="pong-save-status" role="status">
                  {matchSaveStatus === 'saving'
                    ? 'Registrando resultado no ranking...'
                    : matchSaveStatus === 'saved'
                      ? 'Resultado salvo no ranking!'
                      : matchSaveStatus === 'skipped'
                        ? 'Resultado não registrado: é necessário pelo menos um jogador conectado à conta.'
                        : 'Não foi possível salvar o resultado. Tente novamente mais tarde.'}
                </p>
              )}
              {snapshot?.status === 'over' && (
                <button
                  className="button-primary"
                  onClick={() => socket.emit('pong:rematch')}
                  disabled={rematchRequested}
                >
                  {rematchRequested ? 'Aguardando adversário...' : 'Jogar novamente'}
                </button>
              )}
              <button className="button-secondary" onClick={onExit}>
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
          <button onClick={onExit}>← Voltar à sala</button>
        </div>
      </div>
      <p className="pong-note">
        Partida online vertical, com simulação e pontuação controladas pelo servidor.
      </p>
    </div>
  )
}
