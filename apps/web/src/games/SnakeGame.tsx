import { useCallback, useEffect, useRef, useState } from 'react'
import {
  isOppositeDirection,
  nextGridPoint,
  type Direction,
  type GridPoint,
} from '@retro-arcade/game-engine'

const SIZE = 20
const START: GridPoint[] = [
  { x: 9, y: 10 },
  { x: 8, y: 10 },
  { x: 7, y: 10 },
]
const randomFood = (parts: GridPoint[]): GridPoint => {
  let point: GridPoint
  do {
    point = { x: Math.floor(Math.random() * SIZE), y: Math.floor(Math.random() * SIZE) }
  } while (parts.some((part) => part.x === point.x && part.y === point.y))
  return point
}

export function SnakeGame({
  onExit,
  onGameOver,
}: {
  onExit: () => void
  onGameOver?: (score: number) => void
}) {
  const [snake, setSnake] = useState<GridPoint[]>(START)
  const [food, setFood] = useState<GridPoint>(() => randomFood(START))
  const directionRef = useRef<Direction>('right')
  const [status, setStatus] = useState<'ready' | 'running' | 'paused' | 'over'>('ready')
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(() => Number(localStorage.getItem('retro-snake-best') || 0))
  const onGameOverRef = useRef(onGameOver)
  useEffect(() => {
    onGameOverRef.current = onGameOver
  }, [onGameOver])
  useEffect(() => {
    if (status === 'over') onGameOverRef.current?.(score)
  }, [status])
  const turn = useCallback((next: Direction) => {
    if (!isOppositeDirection(directionRef.current, next)) directionRef.current = next
  }, [])
  const reset = useCallback(() => {
    setSnake(START)
    setFood(randomFood(START))
    directionRef.current = 'right'
    setScore(0)
    setStatus('running')
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const keys: Record<string, Direction> = {
        ArrowUp: 'up',
        w: 'up',
        ArrowDown: 'down',
        s: 'down',
        ArrowLeft: 'left',
        a: 'left',
        ArrowRight: 'right',
        d: 'right',
      }
      const next = keys[event.key]
      if (next) {
        event.preventDefault()
        turn(next)
        if (status === 'ready') setStatus('running')
      }
      if (event.code === 'Space') {
        event.preventDefault()
        setStatus((v) =>
          v === 'running' ? 'paused' : v === 'paused' || v === 'ready' ? 'running' : v,
        )
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [turn, status])

  useEffect(() => {
    if (status !== 'running') return
    const timer = window.setInterval(
      () => {
        setSnake((current) => {
          const head = nextGridPoint(current[0], directionRef.current)
          const ate = head.x === food.x && head.y === food.y
          const body = ate ? current : current.slice(0, -1)
          if (
            head.x < 0 ||
            head.y < 0 ||
            head.x >= SIZE ||
            head.y >= SIZE ||
            body.some((part) => part.x === head.x && part.y === head.y)
          ) {
            setStatus('over')
            return current
          }
          const next = [head, ...current]
          if (!ate) next.pop()
          else {
            setScore((value) => {
              const updated = value + 10
              setBest((record) => {
                const high = Math.max(record, updated)
                localStorage.setItem('retro-snake-best', String(high))
                return high
              })
              return updated
            })
            setFood(randomFood(next))
          }
          return next
        })
      },
      Math.max(65, 145 - score * 1.2),
    )
    return () => window.clearInterval(timer)
  }, [status, food, score])

  const cells = Array.from({ length: SIZE * SIZE }, (_, index) => ({
    x: index % SIZE,
    y: Math.floor(index / SIZE),
  }))
  return (
    <div className="arcade-game snake-game">
      <div className="game-toolbar">
        <div>
          <span className="eyebrow">ARCADE / 001</span>
          <h2>
            Snake <small>CLASSIC</small>
          </h2>
        </div>
        <div className="game-scores">
          <span>
            PONTOS <b>{score}</b>
          </span>
          <span>
            RECORDE <b>{best}</b>
          </span>
        </div>
      </div>
      <div className="snake-board-wrap">
        <div className="snake-board" role="img" aria-label={`Tabuleiro Snake, pontuação ${score}`}>
          {cells.map((cell) => {
            const head = snake[0].x === cell.x && snake[0].y === cell.y
            const body = snake.some(
              (part, index) => index > 0 && part.x === cell.x && part.y === cell.y,
            )
            const isFood = food.x === cell.x && food.y === cell.y
            return (
              <span
                key={cell.y * SIZE + cell.x}
                className={
                  head
                    ? 'snake-cell head'
                    : body
                      ? 'snake-cell body'
                      : isFood
                        ? 'snake-cell food'
                        : 'snake-cell'
                }
              />
            )
          })}
        </div>
        {status !== 'running' && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">
                {status === 'over' ? 'FIM DE JOGO' : status === 'paused' ? 'PAUSADO' : 'PRONTO?'}
              </span>
              <h3>
                {status === 'over'
                  ? 'Boa tentativa!'
                  : status === 'paused'
                    ? 'Respire.'
                    : 'Vamos jogar?'}
              </h3>
              <p>
                {status === 'over'
                  ? `Você fez ${score} pontos.`
                  : 'Use as setas ou WASD para movimentar.'}
              </p>
              <button
                className="button-primary"
                onClick={status === 'over' ? reset : () => setStatus('running')}
              >
                {status === 'over'
                  ? '↻ Jogar novamente'
                  : status === 'paused'
                    ? '▶ Continuar'
                    : '▶ Começar'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="game-controls">
        <div className="control-hint">
          ⌨ SETAS / WASD <span>•</span> ESPAÇO PAUSA
        </div>
        <div className="dpad">
          <button onClick={() => turn('up')} aria-label="Cima">
            ↑
          </button>
          <div>
            <button onClick={() => turn('left')} aria-label="Esquerda">
              ←
            </button>
            <button onClick={() => turn('down')} aria-label="Baixo">
              ↓
            </button>
            <button onClick={() => turn('right')} aria-label="Direita">
              →
            </button>
          </div>
        </div>
        <div className="control-actions">
          <button
            onClick={() =>
              setStatus((v) => (v === 'running' ? 'paused' : v === 'paused' ? 'running' : v))
            }
          >
            {status === 'running' ? 'Ⅱ Pausar' : '▶ Continuar'}
          </button>
          <button onClick={reset}>↻ Reiniciar</button>
        </div>
      </div>
      <button className="back-to-arcade" onClick={onExit}>
        ← Voltar ao fliperama
      </button>
    </div>
  )
}
