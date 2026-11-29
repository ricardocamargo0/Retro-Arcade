import { useCallback, useEffect, useRef, useState } from 'react'

const W = 800,
  H = 420,
  PADDLE_H = 92,
  PADDLE_W = 12
type Match = {
  ballX: number
  ballY: number
  vx: number
  vy: number
  leftY: number
  rightY: number
  left: number
  right: number
}
const freshMatch = (): Match => ({
  ballX: W / 2,
  ballY: H / 2,
  vx: 5 * (Math.random() > 0.5 ? 1 : -1),
  vy: Math.random() * 4 - 2,
  leftY: H / 2 - PADDLE_H / 2,
  rightY: H / 2 - PADDLE_H / 2,
  left: 0,
  right: 0,
})

export function PongGame({ onExit }: { onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const matchRef = useRef<Match>(freshMatch())
  const keys = useRef<Record<string, boolean>>({})
  const [status, setStatus] = useState<'ready' | 'running' | 'paused' | 'over'>('ready')
  const [score, setScore] = useState({ left: 0, right: 0 })
  const [winner, setWinner] = useState('')
  const reset = useCallback(() => {
    matchRef.current = freshMatch()
    setScore({ left: 0, right: 0 })
    setWinner('')
    setStatus('running')
  }, [])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'w', 's', ' '].includes(event.key)) event.preventDefault()
      keys.current[event.key.toLowerCase()] = true
      if (event.code === 'Space')
        setStatus((v) =>
          v === 'running' ? 'paused' : v === 'paused' || v === 'ready' ? 'running' : v,
        )
    }
    const up = (event: KeyboardEvent) => {
      keys.current[event.key.toLowerCase()] = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current,
      ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let frame = 0
    const draw = () => {
      const m = matchRef.current
      if (status === 'running') {
        if (keys.current.w) m.leftY -= 7
        if (keys.current.s) m.leftY += 7
        if (keys.current.arrowup) m.rightY -= 7
        if (keys.current.arrowdown) m.rightY += 7
        m.leftY = Math.max(0, Math.min(H - PADDLE_H, m.leftY))
        m.rightY = Math.max(0, Math.min(H - PADDLE_H, m.rightY))
        m.ballX += m.vx
        m.ballY += m.vy
        if (m.ballY < 9 || m.ballY > H - 9) m.vy *= -1
        if (
          m.vx < 0 &&
          m.ballX < 38 &&
          m.ballX > 25 &&
          m.ballY > m.leftY - 9 &&
          m.ballY < m.leftY + PADDLE_H + 9
        ) {
          m.vx = Math.abs(m.vx) * 1.04
          m.vy += (m.ballY - (m.leftY + PADDLE_H / 2)) * 0.08
        }
        if (
          m.vx > 0 &&
          m.ballX > W - 38 &&
          m.ballX < W - 25 &&
          m.ballY > m.rightY - 9 &&
          m.ballY < m.rightY + PADDLE_H + 9
        ) {
          m.vx = -Math.abs(m.vx) * 1.04
          m.vy += (m.ballY - (m.rightY + PADDLE_H / 2)) * 0.08
        }
        if (m.ballX < 0 || m.ballX > W) {
          if (m.ballX < 0) m.right += 1
          else m.left += 1
          setScore({ left: m.left, right: m.right })
          if (m.left >= 7 || m.right >= 7) {
            setWinner(m.left >= 7 ? 'PLAYER 1' : 'PLAYER 2')
            setStatus('over')
          } else {
            m.ballX = W / 2
            m.ballY = H / 2
            m.vx = m.ballX < W / 2 ? 5 : -5
            m.vy = Math.random() * 4 - 2
          }
        }
      }
      ctx.clearRect(0, 0, W, H)
      ctx.fillStyle = '#0b0d17'
      ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = '#30354b'
      ctx.setLineDash([10, 12])
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(W / 2, 0)
      ctx.lineTo(W / 2, H)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.shadowBlur = 18
      ctx.shadowColor = '#c7ff48'
      ctx.fillStyle = '#c7ff48'
      ctx.fillRect(22, m.leftY, PADDLE_W, PADDLE_H)
      ctx.shadowColor = '#50eaff'
      ctx.fillStyle = '#50eaff'
      ctx.fillRect(W - 34, m.rightY, PADDLE_W, PADDLE_H)
      ctx.shadowColor = '#fff'
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(m.ballX, m.ballY, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [status])

  return (
    <div className="arcade-game pong-game">
      <div className="game-toolbar">
        <div>
          <span className="eyebrow">ARCADE / 002</span>
          <h2>
            Pong <small>VERSUS</small>
          </h2>
        </div>
        <div className="pong-score">
          <span>
            PLAYER 1 <b>{score.left}</b>
          </span>
          <i>:</i>
          <span>
            PLAYER 2 <b>{score.right}</b>
          </span>
        </div>
      </div>
      <div className="pong-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          aria-label="Quadra de Pong para dois jogadores"
        />
        {status !== 'running' && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">
                {status === 'over'
                  ? 'FIM DA PARTIDA'
                  : status === 'paused'
                    ? 'PAUSADO'
                    : '2 JOGADORES / 1 TECLADO'}
              </span>
              <h3>
                {status === 'over'
                  ? `${winner} VENCEU!`
                  : status === 'paused'
                    ? 'Intervalo.'
                    : 'Pronto para o duelo?'}
              </h3>
              <p>
                {status === 'over' ? 'Melhor de sete pontos concluído.' : 'P1: W / S  •  P2: ↑ / ↓'}
              </p>
              <button
                className="button-primary"
                onClick={status === 'over' ? reset : () => setStatus('running')}
              >
                {status === 'over'
                  ? '↻ Nova partida'
                  : status === 'paused'
                    ? '▶ Continuar'
                    : '▶ Começar'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="pong-controls">
        <div>
          <b className="lime-text">P1</b>
          <span> W / S</span>
        </div>
        <div>
          <b className="cyan-text">P2</b>
          <span> ↑ / ↓</span>
        </div>
        <div className="control-actions">
          <button
            onClick={() =>
              setStatus((v) => (v === 'running' ? 'paused' : v === 'paused' ? 'running' : v))
            }
          >
            Ⅱ / ▶ Pausar
          </button>
          <button onClick={reset}>↻ Reiniciar</button>
        </div>
      </div>
      <p className="pong-note">
        Primeiro a marcar 7 pontos vence. Partida local — os dois jogadores usam o mesmo
        dispositivo.
      </p>
      <button className="back-to-arcade" onClick={onExit}>
        ← Voltar ao fliperama
      </button>
    </div>
  )
}
