import { useCallback, useEffect, useRef, useState } from 'react'

const W = 420
const H = 800
const PADDLE_W = 92
const PADDLE_H = 12
type GameMode = 'bot' | 'local'
type Match = {
  ballX: number
  ballY: number
  vx: number
  vy: number
  topX: number
  bottomX: number
  top: number
  bottom: number
}
const freshMatch = (): Match => ({
  ballX: W / 2,
  ballY: H / 2,
  vx: Math.random() * 1.6 - 0.8,
  vy: Math.random() > 0.5 ? 2.2 : -2.2,
  topX: W / 2 - PADDLE_W / 2,
  bottomX: W / 2 - PADDLE_W / 2,
  top: 0,
  bottom: 0,
})

function accelerateBall(match: Match): void {
  const currentSpeed = Math.hypot(match.vx, match.vy)
  const nextSpeed = Math.min(7.2, currentSpeed + 0.14)
  const scale = nextSpeed / Math.max(currentSpeed, 0.001)
  match.vx *= scale
  match.vy *= scale
}

export function PongGame({ onExit }: { onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const matchRef = useRef<Match>(freshMatch())
  const keys = useRef<Record<string, boolean>>({})
  const [mode, setMode] = useState<GameMode | null>(null)
  const [status, setStatus] = useState<'ready' | 'running' | 'paused' | 'over'>('ready')
  const [score, setScore] = useState({ top: 0, bottom: 0 })
  const [winner, setWinner] = useState('')

  const startMode = useCallback((nextMode: GameMode) => {
    matchRef.current = freshMatch()
    keys.current = {}
    setScore({ top: 0, bottom: 0 })
    setWinner('')
    setMode(nextMode)
    setStatus('running')
  }, [])

  const reset = useCallback(() => {
    if (mode) startMode(mode)
  }, [mode, startMode])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (['arrowleft', 'arrowright', 'a', 'd', 'j', 'l', ' '].includes(key)) {
        event.preventDefault()
      }
      keys.current[key] = true
      if (event.code === 'Space' && mode) {
        setStatus((value) =>
          value === 'running' ? 'paused' : value === 'paused' ? 'running' : value,
        )
      }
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
  }, [mode])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let frame = 0
    const draw = () => {
      const match = matchRef.current
      if (status === 'running' && mode) {
        if (mode === 'bot') {
          const target = match.ballY < H * 0.68 ? match.ballX - PADDLE_W / 2 : W / 2 - PADDLE_W / 2
          const delta = target - match.topX
          match.topX += Math.max(-3.6, Math.min(3.6, delta))
          if (keys.current.a || keys.current.arrowleft) match.bottomX -= 7
          if (keys.current.d || keys.current.arrowright) match.bottomX += 7
        } else {
          if (keys.current.a || keys.current.arrowleft) match.topX -= 7
          if (keys.current.d || keys.current.arrowright) match.topX += 7
          if (keys.current.j) match.bottomX -= 7
          if (keys.current.l) match.bottomX += 7
        }

        match.topX = Math.max(0, Math.min(W - PADDLE_W, match.topX))
        match.bottomX = Math.max(0, Math.min(W - PADDLE_W, match.bottomX))
        match.ballX += match.vx
        match.ballY += match.vy

        if (match.ballX < 9 || match.ballX > W - 9) {
          match.vx *= -1
          match.ballX = Math.max(9, Math.min(W - 9, match.ballX))
        }

        if (
          match.vy < 0 &&
          match.ballY < 38 &&
          match.ballY > 25 &&
          match.ballX > match.topX - 9 &&
          match.ballX < match.topX + PADDLE_W + 9
        ) {
          match.vy = Math.abs(match.vy)
          match.vx += (match.ballX - (match.topX + PADDLE_W / 2)) * 0.08
          accelerateBall(match)
        }
        if (
          match.vy > 0 &&
          match.ballY > H - 38 &&
          match.ballY < H - 25 &&
          match.ballX > match.bottomX - 9 &&
          match.ballX < match.bottomX + PADDLE_W + 9
        ) {
          match.vy = -Math.abs(match.vy)
          match.vx += (match.ballX - (match.bottomX + PADDLE_W / 2)) * 0.08
          accelerateBall(match)
        }

        if (match.ballY < 0 || match.ballY > H) {
          if (match.ballY < 0) match.bottom += 1
          else match.top += 1
          setScore({ top: match.top, bottom: match.bottom })
          if (match.top >= 7 || match.bottom >= 7) {
            setWinner(
              match.top >= 7
                ? mode === 'bot'
                  ? 'BOT'
                  : 'PLAYER 1'
                : mode === 'bot'
                  ? 'VOCÊ'
                  : 'PLAYER 2',
            )
            setStatus('over')
          } else {
            match.ballX = W / 2
            match.ballY = H / 2
            match.vx = Math.random() * 1.6 - 0.8
            match.vy = match.top > match.bottom ? 2.2 : -2.2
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
      ctx.moveTo(0, H / 2)
      ctx.lineTo(W, H / 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.shadowBlur = 18
      ctx.shadowColor = '#c7ff48'
      ctx.fillStyle = '#c7ff48'
      ctx.fillRect(match.topX, 22, PADDLE_W, PADDLE_H)
      ctx.shadowColor = '#50eaff'
      ctx.fillStyle = '#50eaff'
      ctx.fillRect(match.bottomX, H - 34, PADDLE_W, PADDLE_H)
      ctx.shadowColor = '#fff'
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(match.ballX, match.ballY, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [mode, status])

  const touch = (direction: -1 | 1 | 0, player: 'top' | 'bottom' = 'bottom') => {
    if (mode === 'local' && player === 'top') {
      keys.current.a = direction === -1
      keys.current.d = direction === 1
    } else if (mode === 'local') {
      keys.current.j = direction === -1
      keys.current.l = direction === 1
    } else {
      keys.current.arrowleft = direction === -1
      keys.current.arrowright = direction === 1
    }
  }

  const topName = mode === 'bot' ? 'BOT' : 'PLAYER 1'
  const bottomName = mode === 'bot' ? 'VOCÊ' : 'PLAYER 2'

  return (
    <div className="arcade-game pong-game pong-vertical">
      <div className="game-toolbar">
        <div>
          <span className="eyebrow">ARCADE / 002</span>
          <h2>
            Pong <small>VERTICAL</small>
          </h2>
        </div>
        <div className="pong-score">
          <span>
            {topName} <b>{score.top}</b>
          </span>
          <i>:</i>
          <span>
            {bottomName} <b>{score.bottom}</b>
          </span>
        </div>
      </div>
      {mode === 'local' && (
        <div
          className="pong-touch-controls pong-touch-controls-top"
          aria-label="Controles do jogador superior"
        >
          <span>PLAYER 1 · TOPO</span>
          <button
            onPointerDown={() => touch(-1, 'top')}
            onPointerUp={() => touch(0, 'top')}
            onPointerLeave={() => touch(0, 'top')}
            onPointerCancel={() => touch(0, 'top')}
            aria-label="Jogador 1 mover para a esquerda"
          >
            ◀
          </button>
          <button
            onPointerDown={() => touch(1, 'top')}
            onPointerUp={() => touch(0, 'top')}
            onPointerLeave={() => touch(0, 'top')}
            onPointerCancel={() => touch(0, 'top')}
            aria-label="Jogador 1 mover para a direita"
          >
            ▶
          </button>
        </div>
      )}
      <div className="pong-canvas-wrap">
        <canvas ref={canvasRef} width={W} height={H} aria-label="Quadra vertical de Pong" />
        {(mode === null || status !== 'running') && (
          <div className="game-overlay">
            <div className="overlay-panel">
              {mode === null ? (
                <>
                  <span className="eyebrow">ESCOLHA SEU DESAFIO</span>
                  <h3>Como quer jogar?</h3>
                  <p>Escolha um modo para começar uma partida de Pong vertical.</p>
                  <div className="pong-mode-options">
                    <button className="button-primary" onClick={() => startMode('bot')}>
                      🤖 Contra Bot
                    </button>
                    <button className="button-primary" onClick={() => startMode('local')}>
                      👥 Contra Player Local
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="eyebrow">
                    {status === 'over' ? 'FIM DA PARTIDA' : 'PARTIDA PAUSADA'}
                  </span>
                  <h3>{status === 'over' ? `${winner} VENCEU!` : 'Hora de respirar.'}</h3>
                  <p>
                    {status === 'over'
                      ? 'Primeiro a marcar 7 pontos vence.'
                      : 'Pressione continuar quando estiver pronto.'}
                  </p>
                  <button
                    className="button-primary"
                    onClick={status === 'over' ? reset : () => setStatus('running')}
                  >
                    {status === 'over' ? '↻ Jogar novamente' : '▶ Continuar'}
                  </button>
                  <button
                    className="button-secondary pong-change-mode"
                    onClick={() => {
                      setMode(null)
                      setStatus('ready')
                    }}
                  >
                    Trocar modo
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      <div
        className="pong-touch-controls pong-touch-controls-bottom"
        aria-label="Controles do jogador inferior"
      >
        {mode === 'local' && <span>PLAYER 2 · BASE</span>}
        <button
          onPointerDown={() => touch(-1)}
          onPointerUp={() => touch(0)}
          onPointerLeave={() => touch(0)}
          onPointerCancel={() => touch(0)}
          aria-label="Mover para a esquerda"
        >
          ◀
        </button>
        <button
          onPointerDown={() => touch(1)}
          onPointerUp={() => touch(0)}
          onPointerLeave={() => touch(0)}
          onPointerCancel={() => touch(0)}
          aria-label="Mover para a direita"
        >
          ▶
        </button>
      </div>
      {mode && (
        <div className="pong-controls">
          <div>
            <b className="lime-text">{topName} / TOPO</b>
            <span>{mode === 'bot' ? ' Controle automático' : ' A / D'}</span>
          </div>
          <div>
            <b className="cyan-text">{bottomName} / BASE</b>
            <span>{mode === 'bot' ? ' ← / → ou A / D' : ' J / L (teclado)'}</span>
          </div>
          <div className="control-actions">
            <button
              onClick={() =>
                setStatus((value) =>
                  value === 'running' ? 'paused' : value === 'paused' ? 'running' : value,
                )
              }
            >
              Ⅱ / ▶ Pausar
            </button>
            <button onClick={reset}>↻ Reiniciar</button>
          </div>
        </div>
      )}
      <p className="pong-note">
        {mode === 'bot'
          ? 'Você controla a raquete inferior. O bot controla a superior.'
          : mode === 'local'
            ? 'P1 controla a raquete superior (A/D); P2 controla a inferior (J/L).'
            : 'Pong vertical: escolha jogar contra o computador ou com outra pessoa.'}
      </p>
      <button className="back-to-arcade" onClick={onExit}>
        ← Voltar ao fliperama
      </button>
    </div>
  )
}
