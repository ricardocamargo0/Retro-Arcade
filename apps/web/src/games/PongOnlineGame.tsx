import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'

const WIDTH = 420
const HEIGHT = 800
const PADDLE_WIDTH = 92
const PADDLE_HEIGHT = 12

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
  const pressed = useRef(new Set<string>())
  const [snapshot, setSnapshot] = useState<PongSnapshot | null>(null)
  const [rematchRequested, setRematchRequested] = useState(false)
  const [rematchVotes, setRematchVotes] = useState(0)
  const mySide = side === 'left' ? 'top' : 'bottom'

  useEffect(() => {
    const update = (next: PongSnapshot) => {
      snapshotRef.current = next
      setSnapshot(next)
      if (next.status === 'playing') {
        setRematchRequested(false)
        setRematchVotes(0)
      }
    }
    const updateRematch = (payload: RematchUpdate) => {
      setRematchVotes(payload.readySides.length)
      setRematchRequested(payload.readySides.includes(mySide))
    }
    socket.on('pong:state', update)
    socket.on('pong:rematch:update', updateRematch)
    socket.emit('pong:ready')
    return () => {
      socket.off('pong:state', update)
      socket.off('pong:rematch:update', updateRematch)
      socket.emit('pong:input', { direction: 0 })
    }
  }, [socket, mySide])

  useEffect(() => {
    const sendInput = () => {
      const left = pressed.current.has('a') || pressed.current.has('arrowleft')
      const right = pressed.current.has('d') || pressed.current.has('arrowright')
      socket.emit('pong:input', { direction: left === right ? 0 : left ? -1 : 1 })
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
      socket.emit('pong:input', { direction: 0 })
    }
  }, [socket])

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
      if (state) {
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
        context.arc(state.ballX, state.ballY, 8, 0, Math.PI * 2)
        context.fill()
        context.shadowBlur = 0
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])

  const myScore = snapshot?.score[mySide] ?? 0
  const opponentScore = snapshot?.score[mySide === 'top' ? 'bottom' : 'top'] ?? 0
  const won = snapshot?.winner === mySide
  const setTouchDirection = (direction: -1 | 1 | 0) => {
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
