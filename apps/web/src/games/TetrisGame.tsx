/**
 * RESPONSABILIDADE: Tetris. Gerencia matriz do tabuleiro, peças, rotação, colisões, linhas completas e próxima peça.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { FourWayTouchControls } from './GameTouchControls'

type Cell = string | null
type Board = Cell[][]
type Piece = { shape: number[][]; color: string; x: number; y: number }
type Status = 'ready' | 'playing' | 'paused' | 'over'

const COLS = 10
const ROWS = 20
const SIZE = 28
const SHAPES = [
  { shape: [[1, 1, 1, 1]], color: '#55e7ff' },
  {
    shape: [
      [1, 1],
      [1, 1],
    ],
    color: '#ffe66d',
  },
  {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
    ],
    color: '#b68cff',
  },
  {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ],
    color: '#69e6a6',
  },
  {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ],
    color: '#ff668f',
  },
  {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ],
    color: '#65a7ff',
  },
  {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ],
    color: '#ffad61',
  },
]
const emptyBoard = (): Board => Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null))
const randomPiece = (): Piece => {
  const item = SHAPES[Math.floor(Math.random() * SHAPES.length)]
  return {
    shape: item.shape.map((row) => [...row]),
    color: item.color,
    x: Math.floor(COLS / 2) - 2,
    y: 0,
  }
}
const rotate = (shape: number[][]) => shape[0].map((_, x) => shape.map((row) => row[x]).reverse())

export function TetrisGame({ onExit }: { onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const nextCanvasRef = useRef<HTMLCanvasElement>(null)
  const boardRef = useRef<Board>(emptyBoard())
  const pieceRef = useRef<Piece>(randomPiece())
  const nextRef = useRef<Piece>(randomPiece())
  const [status, setStatus] = useState<Status>('ready')
  const [score, setScore] = useState(0)
  const [lines, setLines] = useState(0)
  const [level, setLevel] = useState(1)

  const collides = useCallback((piece: Piece, dx = 0, dy = 0, shape = piece.shape) => {
    return shape.some((row, y) =>
      row.some((cell, x) => {
        if (!cell) return false
        const px = piece.x + x + dx
        const py = piece.y + y + dy
        return px < 0 || px >= COLS || py >= ROWS || (py >= 0 && boardRef.current[py][px] !== null)
      }),
    )
  }, [])

  const spawn = useCallback(() => {
    pieceRef.current = { ...nextRef.current, x: 3, y: 0 }
    nextRef.current = randomPiece()
    if (collides(pieceRef.current)) setStatus('over')
  }, [collides])

  const lockPiece = useCallback(() => {
    const board = boardRef.current.map((row) => [...row])
    const piece = pieceRef.current
    piece.shape.forEach((row, y) =>
      row.forEach((cell, x) => {
        if (cell && piece.y + y >= 0) board[piece.y + y][piece.x + x] = piece.color
      }),
    )
    const remaining = board.filter((row) => row.some((cell) => cell === null))
    const cleared = ROWS - remaining.length
    boardRef.current = [
      ...Array.from({ length: cleared }, () => Array<Cell>(COLS).fill(null)),
      ...remaining,
    ]
    if (cleared) {
      const points = [0, 100, 300, 500, 800][cleared] * level
      setScore((value) => value + points)
      setLines((value) => value + cleared)
      setLevel(Math.floor((lines + cleared) / 10) + 1)
    }
    spawn()
  }, [level, lines, spawn])

  const move = useCallback(
    (dx: number, dy: number) => {
      const piece = pieceRef.current
      if (!collides(piece, dx, dy)) {
        piece.x += dx
        piece.y += dy
        return true
      }
      if (dy > 0) lockPiece()
      return false
    },
    [collides, lockPiece],
  )

  const turn = useCallback(() => {
    const piece = pieceRef.current
    const rotated = rotate(piece.shape)
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(piece, kick, 0, rotated)) {
        piece.shape = rotated
        piece.x += kick
        break
      }
    }
  }, [collides])

  const hardDrop = useCallback(() => {
    let distance = 0
    while (!collides(pieceRef.current, 0, 1)) {
      pieceRef.current.y += 1
      distance++
    }
    if (distance) setScore((value) => value + distance * 2)
    lockPiece()
  }, [collides, lockPiece])

  const start = useCallback(() => {
    boardRef.current = emptyBoard()
    pieceRef.current = randomPiece()
    pieceRef.current.x = 3
    nextRef.current = randomPiece()
    setScore(0)
    setLines(0)
    setLevel(1)
    setStatus('playing')
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(event.key))
        event.preventDefault()
      if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
        setStatus((value) =>
          value === 'playing' ? 'paused' : value === 'paused' ? 'playing' : value,
        )
        return
      }
      if (status === 'ready' && event.key.startsWith('Arrow')) setStatus('playing')
      if (status !== 'playing') return
      if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') move(-1, 0)
      else if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') move(1, 0)
      else if (event.key === 'ArrowDown' || event.key.toLowerCase() === 's') move(0, 1)
      else if (event.key === 'ArrowUp' || event.key.toLowerCase() === 'w') turn()
      else if (event.code === 'Space') hardDrop()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hardDrop, move, status, turn])

  useEffect(() => {
    if (status !== 'playing') return
    const timer = window.setInterval(() => move(0, 1), Math.max(90, 720 - (level - 1) * 55))
    return () => window.clearInterval(timer)
  }, [level, move, status])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#070a17'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#ffffff12'
    ctx.lineWidth = 1
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath()
      ctx.moveTo(0, y * SIZE)
      ctx.lineTo(COLS * SIZE, y * SIZE)
      ctx.stroke()
    }
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath()
      ctx.moveTo(x * SIZE, 0)
      ctx.lineTo(x * SIZE, ROWS * SIZE)
      ctx.stroke()
    }
    const drawCell = (x: number, y: number, color: string) => {
      ctx.fillStyle = color
      ctx.shadowColor = color
      ctx.shadowBlur = 8
      ctx.fillRect(x * SIZE + 2, y * SIZE + 2, SIZE - 4, SIZE - 4)
      ctx.shadowBlur = 0
      ctx.strokeStyle = '#ffffff55'
      ctx.strokeRect(x * SIZE + 3, y * SIZE + 3, SIZE - 6, SIZE - 6)
    }
    boardRef.current.forEach((row, y) =>
      row.forEach((cell, x) => {
        if (cell) drawCell(x, y, cell)
      }),
    )
    const piece = pieceRef.current
    piece.shape.forEach((row, y) =>
      row.forEach((cell, x) => {
        if (cell && piece.y + y >= 0) drawCell(piece.x + x, piece.y + y, piece.color)
      }),
    )
  }, [status, score, lines, level])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let frame = 0
    const render = () => {
      const board = boardRef.current
      const piece = pieceRef.current
      ctx.fillStyle = '#070a17'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.strokeStyle = '#ffffff12'
      for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath()
        ctx.moveTo(0, y * SIZE)
        ctx.lineTo(COLS * SIZE, y * SIZE)
        ctx.stroke()
      }
      for (let x = 0; x <= COLS; x++) {
        ctx.beginPath()
        ctx.moveTo(x * SIZE, 0)
        ctx.lineTo(x * SIZE, ROWS * SIZE)
        ctx.stroke()
      }
      const cell = (x: number, y: number, color: string) => {
        ctx.fillStyle = color
        ctx.shadowColor = color
        ctx.shadowBlur = 7
        ctx.fillRect(x * SIZE + 2, y * SIZE + 2, SIZE - 4, SIZE - 4)
        ctx.shadowBlur = 0
      }
      board.forEach((row, y) =>
        row.forEach((color, x) => {
          if (color) cell(x, y, color)
        }),
      )
      piece.shape.forEach((row, y) =>
        row.forEach((value, x) => {
          if (value && piece.y + y >= 0) cell(piece.x + x, piece.y + y, piece.color)
        }),
      )

      const preview = nextCanvasRef.current?.getContext('2d')
      if (preview) {
        preview.clearRect(0, 0, 112, 112)
        preview.fillStyle = '#070a17'
        preview.fillRect(0, 0, 112, 112)
        const next = nextRef.current
        const block = 22
        const shapeWidth = next.shape[0].length * block
        const shapeHeight = next.shape.length * block
        const offsetX = (112 - shapeWidth) / 2
        const offsetY = (112 - shapeHeight) / 2
        next.shape.forEach((row, y) =>
          row.forEach((value, x) => {
            if (!value) return
            const px = offsetX + x * block
            const py = offsetY + y * block
            preview.fillStyle = next.color
            preview.shadowColor = next.color
            preview.shadowBlur = 8
            preview.fillRect(px + 2, py + 2, block - 4, block - 4)
            preview.shadowBlur = 0
            preview.strokeStyle = '#ffffff88'
            preview.strokeRect(px + 2, py + 2, block - 4, block - 4)
          }),
        )
      }
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <section className="arcade-game tetris-game">
      <header className="game-toolbar">
        <div>
          <span className="eyebrow">RETRO ARCADE / PUZZLE CLASSIC</span>
          <h2>TETRIS</h2>
        </div>
        <div className="game-scores">
          <span>
            PONTOS <b>{score.toLocaleString('pt-BR')}</b>
          </span>
          <span>
            LINHAS <b>{lines}</b>
          </span>
          <span>
            NÍVEL <b>{level}</b>
          </span>
        </div>
      </header>
      <div className="tetris-board-wrap">
        <div className="tetris-next">
          <span>PRÓXIMA PEÇA</span>
          <canvas
            ref={nextCanvasRef}
            width={112}
            height={112}
            aria-label="Prévia do formato e da cor da próxima peça"
          />
        </div>
        <canvas
          ref={canvasRef}
          width={COLS * SIZE}
          height={ROWS * SIZE}
          aria-label="Tabuleiro de Tetris"
        />
        <div className="tetris-side-stats">
          <span>LINHAS</span>
          <b>{lines}</b>
          <span>NÍVEL</span>
          <b>{level}</b>
          <span>CONTROLES</span>
          <small>
            ← → mover
            <br />↑ girar
            <br />↓ descer
            <br />
            ESPAÇO queda
          </small>
        </div>
        {status !== 'playing' && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">
                {status === 'over'
                  ? 'FIM DE JOGO'
                  : status === 'paused'
                    ? 'PAUSADO'
                    : 'RETRO ARCADE'}
              </span>
              <h3>
                {status === 'over'
                  ? 'A pilha chegou ao topo.'
                  : status === 'paused'
                    ? 'Pausa estratégica.'
                    : 'Prepare as peças!'}
              </h3>
              <p>
                Complete linhas para pontuar. Quanto mais linhas limpar de uma vez, maior a
                recompensa.
              </p>
              <button
                className="button-primary"
                onClick={() => (status === 'paused' ? setStatus('playing') : start())}
              >
                {status === 'paused'
                  ? '▶ Continuar'
                  : status === 'over'
                    ? '↻ Jogar novamente'
                    : '▶ Jogar'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="game-controls mobile-only-controls">
        <FourWayTouchControls
          onLeft={() => move(-1, 0)}
          onRight={() => move(1, 0)}
          onDown={() => move(0, 1)}
          onUp={turn}
        />
        <div className="control-actions">
          <button onClick={hardDrop}>↓ QUEDA</button>
          <button
            onClick={() => setStatus((value) => (value === 'playing' ? 'paused' : 'playing'))}
          >
            Ⅱ PAUSAR
          </button>
        </div>
      </div>
      <p className="game-help">
        Use as setas para mover e girar as peças. Espaço faz a queda instantânea; P ou Esc pausa a
        partida.
      </p>
      <button className="game-exit" onClick={onExit}>
        ← Voltar ao catálogo
      </button>
    </section>
  )
}
