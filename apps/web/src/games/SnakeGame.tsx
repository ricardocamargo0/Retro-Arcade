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
type SnakeMode = 'classic' | 'no-walls' | 'levels'
type Status = 'ready' | 'running' | 'paused' | 'over' | 'complete'

const MODE_LABELS: Record<SnakeMode, string> = {
  classic: 'Clássico',
  'no-walls': 'Sem paredes',
  levels: 'Fases',
}

function createObstacles(level: number): GridPoint[] {
  if (level < 1) return []
  const cells = new Map<string, GridPoint>()
  const add = (x: number, y: number) => {
    if (x < 1 || y < 1 || x >= SIZE - 1 || y >= SIZE - 1) return
    if (x >= 6 && x <= 12 && y >= 7 && y <= 13) return
    cells.set(`${x},${y}`, { x, y })
  }
  const gapA = 2 + ((level * 3) % 14)
  const gapB = 2 + ((level * 5 + 4) % 14)
  const verticalCount = Math.min(2 + Math.floor(level / 5), 5)
  for (let wall = 0; wall < verticalCount; wall++) {
    const x = wall % 2 === 0 ? 3 + wall * 2 : 16 - (wall - 1) * 2
    for (let y = 2; y < SIZE - 2; y++) {
      if (Math.abs(y - (wall % 2 === 0 ? gapA : gapB)) > 1) add(x, y)
    }
  }
  if (level >= 4) {
    const horizontalCount = Math.min(1 + Math.floor((level - 4) / 7), 3)
    for (let wall = 0; wall < horizontalCount; wall++) {
      const y = wall % 2 === 0 ? 4 + wall * 4 : 15 - wall
      const gap = 2 + ((level * 7 + wall * 5) % 14)
      for (let x = 2; x < SIZE - 2; x++) {
        if (Math.abs(x - gap) > 1) add(x, y)
      }
    }
  }
  return [...cells.values()]
}

function randomFood(snake: GridPoint[], obstacles: GridPoint[]): GridPoint {
  const occupied = new Set([
    ...snake.map((part) => `${part.x},${part.y}`),
    ...obstacles.map((part) => `${part.x},${part.y}`),
  ])
  const free: GridPoint[] = []
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y })
    }
  }
  return free.length ? free[Math.floor(Math.random() * free.length)] : { x: 0, y: 0 }
}

export function SnakeGame({
  onExit,
  onGameOver,
}: {
  onExit: () => void
  onGameOver?: (score: number) => void
}) {
  const [mode, setMode] = useState<SnakeMode>('classic')
  const [snake, setSnake] = useState<GridPoint[]>(START)
  const [obstacles, setObstacles] = useState<GridPoint[]>([])
  const [food, setFood] = useState<GridPoint>(() => randomFood(START, []))
  const directionRef = useRef<Direction>('right')
  const [status, setStatus] = useState<Status>('ready')
  const [score, setScore] = useState(0)
  const [level, setLevel] = useState(1)
  const [best, setBest] = useState(() => Number(localStorage.getItem('retro-snake-best') || 0))
  const onGameOverRef = useRef(onGameOver)

  useEffect(() => {
    onGameOverRef.current = onGameOver
  }, [onGameOver])
  useEffect(() => {
    if (status === 'over' || status === 'complete') {
      onGameOverRef.current?.(Math.max(score, best))
    }
  }, [status, score, best])

  const turn = useCallback((next: Direction) => {
    if (!isOppositeDirection(directionRef.current, next)) directionRef.current = next
  }, [])

  const startGame = useCallback(
    (selectedMode: SnakeMode = mode) => {
      const initialObstacles = selectedMode === 'levels' ? createObstacles(1) : []
      setMode(selectedMode)
      setSnake(START)
      setObstacles(initialObstacles)
      setFood(randomFood(START, initialObstacles))
      directionRef.current = 'right'
      setScore(0)
      setLevel(1)
      setStatus('running')
    },
    [mode],
  )

  const reset = useCallback(() => startGame(mode), [mode, startGame])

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
        setStatus((value) =>
          value === 'running'
            ? 'paused'
            : value === 'paused' || value === 'ready'
              ? 'running'
              : value,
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
          const rawHead = nextGridPoint(current[0], directionRef.current)
          const head =
            mode === 'no-walls'
              ? { x: (rawHead.x + SIZE) % SIZE, y: (rawHead.y + SIZE) % SIZE }
              : rawHead
          const ate = head.x === food.x && head.y === food.y
          const body = ate ? current : current.slice(0, -1)
          const hitWall =
            mode !== 'no-walls' && (head.x < 0 || head.y < 0 || head.x >= SIZE || head.y >= SIZE)
          const hitBody = body.some((part) => part.x === head.x && part.y === head.y)
          const hitObstacle = obstacles.some((part) => part.x === head.x && part.y === head.y)
          if (hitWall || hitBody || hitObstacle) {
            setStatus('over')
            return current
          }

          const next = [head, ...current]
          if (!ate) next.pop()
          else {
            const updatedScore = score + 10
            setScore(updatedScore)
            setBest((record) => {
              const high = Math.max(record, updatedScore)
              localStorage.setItem('retro-snake-best', String(high))
              return high
            })
            if (mode === 'levels') {
              const nextLevel = Math.min(30, Math.floor(updatedScore / 50) + 1)
              if (nextLevel > level) {
                setLevel(nextLevel)
                const nextObstacles = createObstacles(nextLevel)
                setObstacles(nextObstacles)
              }
              if (updatedScore >= 1500) setStatus('complete')
            }
            setFood(
              randomFood(
                next,
                mode === 'levels'
                  ? createObstacles(Math.min(30, Math.floor(updatedScore / 50) + 1))
                  : obstacles,
              ),
            )
          }
          return next
        })
      },
      Math.max(
        92,
        155 -
          Math.min(18, Math.floor(score / 10)) * 3 -
          (mode === 'levels' ? (level - 1) * 0.6 : 0),
      ),
    )
    return () => window.clearInterval(timer)
  }, [status, food, score, mode, obstacles, level])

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
            Snake <small>{MODE_LABELS[mode].toUpperCase()}</small>
          </h2>
        </div>
        <div className="game-scores">
          <span>
            PONTOS <b>{score}</b>
          </span>
          {mode === 'levels' && (
            <span>
              FASE <b>{level}/30</b>
            </span>
          )}
          <span>
            RECORDE <b>{best}</b>
          </span>
        </div>
      </div>

      <div className="snake-mode-picker" aria-label="Modo de jogo">
        <span className="eyebrow">ESCOLHA O MODO</span>
        <div className="snake-mode-options">
          {(['classic', 'no-walls', 'levels'] as SnakeMode[]).map((option) => (
            <button
              key={option}
              className={mode === option ? 'selected' : ''}
              onClick={() => {
                if (status !== 'running') setMode(option)
              }}
              disabled={status === 'running'}
            >
              {MODE_LABELS[option]}
              <small>
                {option === 'classic'
                  ? 'Paredes eliminam'
                  : option === 'no-walls'
                    ? 'Atravesse as bordas'
                    : '30 fases e obstáculos'}
              </small>
            </button>
          ))}
        </div>
      </div>

      <div className="snake-board-wrap">
        <div
          className={`snake-board ${mode === 'no-walls' ? 'wrap-mode' : ''}`}
          role="img"
          aria-label={`Tabuleiro Snake, pontuação ${score}`}
        >
          {cells.map((cell) => {
            const head = snake[0].x === cell.x && snake[0].y === cell.y
            const body = snake.some(
              (part, index) => index > 0 && part.x === cell.x && part.y === cell.y,
            )
            const isFood = food.x === cell.x && food.y === cell.y
            const isObstacle = obstacles.some((part) => part.x === cell.x && part.y === cell.y)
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
                        : isObstacle
                          ? 'snake-cell obstacle'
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
                {status === 'over'
                  ? 'FIM DE JOGO'
                  : status === 'complete'
                    ? 'CAMPEÃO!'
                    : status === 'paused'
                      ? 'PAUSADO'
                      : 'PRONTO?'}
              </span>
              <h3>
                {status === 'over'
                  ? 'Boa tentativa!'
                  : status === 'complete'
                    ? '30 fases concluídas!'
                    : status === 'paused'
                      ? 'Respire.'
                      : 'Vamos jogar?'}
              </h3>
              <p>
                {status === 'over'
                  ? `Você fez ${score} pontos.`
                  : status === 'complete'
                    ? 'Você dominou todos os desafios.'
                    : 'Use as setas ou WASD para movimentar.'}
              </p>
              <button
                className="button-primary"
                onClick={
                  status === 'over' || status === 'complete' ? reset : () => setStatus('running')
                }
              >
                {status === 'over' || status === 'complete'
                  ? '↻ Jogar novamente'
                  : status === 'paused'
                    ? '▶ Continuar'
                    : '▶ Começar'}
              </button>
            </div>
          </div>
        )}
      </div>

      {mode === 'levels' && (
        <div className="snake-level-progress">
          <span>FASE {level} DE 30</span>
          <div>
            <i style={{ width: `${(score % 50) * 2}%` }} />
          </div>
          <span>{Math.max(0, 50 - (score % 50))} pts para próxima</span>
        </div>
      )}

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
              setStatus((value) =>
                value === 'running' ? 'paused' : value === 'paused' ? 'running' : value,
              )
            }
          >
            {' '}
            {status === 'running' ? 'Ⅱ Pausar' : '▶ Continuar'}{' '}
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
