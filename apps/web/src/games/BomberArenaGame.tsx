/**
 * RESPONSABILIDADE: Bomber Arena local. Implementa mapa, jogadores, bombas, explosões em cadeia, power-ups e renderização Canvas.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { FourWayTouchControls } from './GameTouchControls'

const COLS = 15,
  ROWS = 13,
  TILE = 40,
  WIDTH = COLS * TILE,
  HEIGHT = ROWS * TILE
type Block = 'wall' | 'crate' | null
type Stage = 'classic' | 'pillars' | 'maze'
type Power = 'fire' | 'bomb' | 'speed' | 'kick' | 'glove'
type Player = {
  id: number
  x: number
  y: number
  alive: boolean
  color: string
  name: string
  fire: number
  capacity: number
  speed: number
  bombs: number
  kick: boolean
  glove: boolean
  score: number
  invulnerable: number
}
type Bomb = {
  x: number
  y: number
  owner: number
  fuse: number
  range: number
  fusion: number
  moving?: { dx: number; dy: number }
}
type Flame = { x: number; y: number; life: number }
type Item = { x: number; y: number; kind: Power }
type ArenaState = {
  map: Block[][]
  players: Player[]
  bombs: Bomb[]
  flames: Flame[]
  items: Item[]
  elapsed: number
  remaining: number
}
const SPAWNS = [
  { x: 1, y: 1 },
  { x: 13, y: 11 },
  { x: 13, y: 1 },
  { x: 1, y: 11 },
]
const COLORS = ['#f2f2f2', '#242a39', '#e84a62', '#e8c84c'],
  NAMES = ['BRANCO', 'PRETO', 'ROSA', 'AMARELO']
const STAGE_NAMES: Record<Stage, string> = {
  classic: 'CLÁSSICA',
  pillars: 'PILARES',
  maze: 'LABIRINTO',
}
const freshArena = (count: number, stage: Stage, scores: number[]): ArenaState => {
  const map: Block[][] = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => {
      if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 || (x % 2 === 0 && y % 2 === 0))
        return 'wall'
      if (stage === 'pillars' && x % 4 === 1 && y % 4 === 1) return 'wall'
      return null
    }),
  )
  if (stage === 'maze')
    for (let y = 2; y < ROWS - 2; y += 4)
      for (let x = 2; x < COLS - 2; x++)
        if ((x + y) % 3 !== 0 && map[y][x] === null) map[y][x] = 'wall'
  SPAWNS.forEach((s) => {
    for (let y = s.y - 1; y <= s.y + 1; y++)
      for (let x = s.x - 1; x <= s.x + 1; x++) if (map[y]?.[x] !== 'wall') map[y][x] = null
  })
  for (let y = 1; y < ROWS - 1; y++)
    for (let x = 1; x < COLS - 1; x++)
      if (
        map[y][x] === null &&
        !SPAWNS.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) <= 2) &&
        Math.random() < 0.43
      )
        map[y][x] = 'crate'
  return {
    map,
    players: SPAWNS.slice(0, count).map((p, id) => ({
      ...p,
      id,
      alive: true,
      color: COLORS[id],
      name: NAMES[id],
      fire: 2,
      capacity: 1,
      speed: 1,
      bombs: 0,
      kick: false,
      glove: false,
      score: scores[id] ?? 0,
      invulnerable: 1.5,
    })),
    bombs: [],
    flames: [],
    items: [],
    elapsed: 0,
    remaining: 180,
  }
}
const flaming = (s: ArenaState, x: number, y: number) =>
  s.flames.some((f) => f.x === x && f.y === y)
const canMove = (s: ArenaState, p: Player, x: number, y: number) => {
  if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1 || s.map[y][x] !== null) return false
  if (s.players.some((o) => o.id !== p.id && o.alive && o.x === x && o.y === y)) return false
  const b = s.bombs.find((v) => v.x === x && v.y === y)
  if (b) {
    if (!p.kick) return false
    const nx = x + (x - p.x),
      ny = y + (y - p.y)
    if (nx < 1 || ny < 1 || nx >= COLS - 1 || ny >= ROWS - 1 || s.map[ny][nx] !== null) return false
    const target = s.bombs.find((v) => v !== b && v.x === nx && v.y === ny)
    if (target) {
      b.fusion = Math.min(4, b.fusion + target.fusion)
      b.range = Math.max(b.range, target.range)
      const targetOwner = s.players.find((v) => v.id === target.owner)
      if (targetOwner) targetOwner.bombs = Math.max(0, targetOwner.bombs - 1)
      s.bombs = s.bombs.filter((v) => v !== target)
      b.x = x
      b.y = y
      return false
    }
    b.x = nx
    b.y = ny
  }
  return true
}
const dropItem = (s: ArenaState, x: number, y: number) => {
  if (Math.random() > 0.34) return
  const kinds: Power[] = ['fire', 'bomb', 'speed', 'kick', 'glove']
  s.items.push({ x, y, kind: kinds[Math.floor(Math.random() * kinds.length)] })
}
// A partida roda localmente no mesmo teclado: cada jogador tem teclas, posição e melhorias próprias.
// Partida local para 2 a 4 pessoas: cada jogador possui controles, posição e melhorias independentes.
export function BomberArenaGame({ onExit }: { onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null),
    stateRef = useRef<ArenaState>(freshArena(2, 'classic', []))
  const [playerCount, setPlayerCount] = useState(2),
    [stage, setStage] = useState<Stage>('classic')
  const [mode, setMode] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready')
  const [aliveCount, setAliveCount] = useState(2),
    [winner, setWinner] = useState<string | null>(null),
    [timeLeft, setTimeLeft] = useState(180)
  const [scores, setScores] = useState([0, 0, 0, 0])
  const moveTimesRef = useRef([0, 0, 0, 0])
  const start = useCallback(() => {
    stateRef.current = freshArena(playerCount, stage, scores)
    setAliveCount(playerCount)
    setWinner(null)
    setTimeLeft(180)
    setMode('playing')
  }, [playerCount, stage, scores])
  const movePlayer = useCallback(
    (id: number, dx: number, dy: number) => {
      if (mode !== 'playing') return
      const s = stateRef.current,
        p = s.players.find((v) => v.id === id)
      if (!p?.alive) return
      const now = Date.now()
      if (now - moveTimesRef.current[id] < Math.max(55, 190 - (p.speed - 1) * 30)) return
      moveTimesRef.current[id] = now
      const x = p.x + dx,
        y = p.y + dy
      if (canMove(s, p, x, y)) {
        p.x = x
        p.y = y
      }
    },
    [mode],
  )
  const placeBomb = useCallback(
    (id: number) => {
      if (mode !== 'playing') return
      const s = stateRef.current,
        p = s.players.find((v) => v.id === id)
      if (!p?.alive || p.bombs >= p.capacity || s.bombs.some((b) => b.x === p.x && b.y === p.y))
        return
      s.bombs.push({ x: p.x, y: p.y, owner: id, fuse: 2.35, range: p.fire, fusion: 1 })
      p.bombs++
    },
    [mode],
  )
  const useGlove = useCallback(
    (id: number) => {
      if (mode !== 'playing') return
      const s = stateRef.current,
        p = s.players.find((v) => v.id === id)
      if (!p?.alive || !p.glove) return
      const b = s.bombs.find((v) => Math.abs(v.x - p.x) + Math.abs(v.y - p.y) === 1)
      if (!b) return
      const dx = Math.sign(b.x - p.x),
        dy = Math.sign(b.y - p.y)
      let tx = b.x,
        ty = b.y
      for (let n = 0; n < 3; n++) {
        const nx = tx + dx,
          ny = ty + dy
        if (s.map[ny]?.[nx] !== null || s.bombs.some((v) => v !== b && v.x === nx && v.y === ny))
          break
        tx = nx
        ty = ny
      }
      if (tx !== b.x || ty !== b.y) {
        b.x = tx
        b.y = ty
        b.fuse = Math.min(b.fuse, 0.7)
      }
    },
    [mode],
  )
  useEffect(() => {
    const controls: Record<
      string,
      { player: number; action: 'up' | 'down' | 'left' | 'right' | 'bomb' | 'special' }
    > = {
      w: { player: 0, action: 'up' },
      s: { player: 0, action: 'down' },
      a: { player: 0, action: 'left' },
      d: { player: 0, action: 'right' },
      ' ': { player: 0, action: 'bomb' },
      q: { player: 0, action: 'special' },
      arrowup: { player: 1, action: 'up' },
      arrowdown: { player: 1, action: 'down' },
      arrowleft: { player: 1, action: 'left' },
      arrowright: { player: 1, action: 'right' },
      enter: { player: 1, action: 'bomb' },
      shift: { player: 1, action: 'special' },
      i: { player: 2, action: 'up' },
      k: { player: 2, action: 'down' },
      j: { player: 2, action: 'left' },
      l: { player: 2, action: 'right' },
      u: { player: 2, action: 'bomb' },
      o: { player: 2, action: 'special' },
      numpad8: { player: 3, action: 'up' },
      numpad5: { player: 3, action: 'down' },
      numpad4: { player: 3, action: 'left' },
      numpad6: { player: 3, action: 'right' },
      numpad0: { player: 3, action: 'bomb' },
      numpaddecimal: { player: 3, action: 'special' },
    }
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (key === 'escape' || key === 'p') {
        setMode((v) => (v === 'playing' ? 'paused' : v === 'paused' ? 'playing' : v))
        return
      }
      const c = controls[key] ?? controls[e.code.toLowerCase()]
      if (!c || c.player >= playerCount) return
      e.preventDefault()
      if (c.action === 'bomb') placeBomb(c.player)
      else if (c.action === 'special') useGlove(c.player)
      else {
        const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const
        const [dx, dy] = dirs[c.action]
        movePlayer(c.player, dx, dy)
      }
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [movePlayer, placeBomb, useGlove, playerCount])
  // Simulação em passos fixos: movimentação, fusão de bombas, explosões, itens e eliminação.
  useEffect(() => {
    if (mode !== 'playing') return
    const timer = window.setInterval(() => {
      const s = stateRef.current
      s.elapsed += 0.05
      s.remaining = Math.max(0, 180 - s.elapsed)
      s.flames = s.flames.filter((f) => {
        f.life -= 0.05
        return f.life > 0
      })
      s.bombs.forEach((b) => {
        if (b.moving) {
          const nx = b.x + b.moving.dx,
            ny = b.y + b.moving.dy
          if (
            s.map[ny]?.[nx] === null &&
            !s.bombs.some((o) => o !== b && o.x === nx && o.y === ny)
          ) {
            b.x = nx
            b.y = ny
          } else b.moving = undefined
        }
      })
      const queue = s.bombs.filter((b) => {
          b.fuse -= 0.05
          return b.fuse <= 0
        }),
        exploded = new Set<Bomb>()
      while (queue.length) {
        const bomb = queue.shift()!
        if (exploded.has(bomb) || !s.bombs.includes(bomb)) continue
        exploded.add(bomb)
        const blast = [{ x: bomb.x, y: bomb.y }]
        if (bomb.fusion > 1) {
          const radius = bomb.fusion === 2 ? 1 : bomb.fusion === 3 ? 3 : 6
          for (let y = bomb.y - radius; y <= bomb.y + radius; y++)
            for (let x = bomb.x - radius; x <= bomb.x + radius; x++)
              if (x >= 1 && y >= 1 && x < COLS - 1 && y < ROWS - 1 && s.map[y][x] !== 'wall')
                blast.push({ x, y })
        } else
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ])
            for (let n = 1; n <= bomb.range; n++) {
              const x = bomb.x + dx * n,
                y = bomb.y + dy * n
              if (s.map[y]?.[x] === 'wall') break
              blast.push({ x, y })
              const chained = s.bombs.find(
                (o) => o !== bomb && o.x === x && o.y === y && !exploded.has(o),
              )
              if (chained) {
                chained.fuse = 0
                queue.push(chained)
              }
              if (s.map[y]?.[x] === 'crate') {
                s.map[y][x] = null
                dropItem(s, x, y)
                break
              }
            }
        if (bomb.fusion > 1)
          for (const cell of blast) {
            if (s.map[cell.y][cell.x] === 'crate') {
              s.map[cell.y][cell.x] = null
              dropItem(s, cell.x, cell.y)
            }
            const chained = s.bombs.find(
              (o) => o !== bomb && o.x === cell.x && o.y === cell.y && !exploded.has(o),
            )
            if (chained) {
              chained.fuse = 0
              queue.push(chained)
            }
          }
        blast.forEach((cell) => s.flames.push({ ...cell, life: 0.62 }))
        const owner = s.players.find((p) => p.id === bomb.owner)
        if (owner) owner.bombs = Math.max(0, owner.bombs - 1)
      }
      if (exploded.size) s.bombs = s.bombs.filter((b) => !exploded.has(b))
      s.items = s.items.filter((item) => {
        const p = s.players.find((v) => v.alive && v.x === item.x && v.y === item.y)
        if (!p) return true
        if (item.kind === 'fire') p.fire = Math.min(8, p.fire + 1)
        if (item.kind === 'bomb') p.capacity = Math.min(8, p.capacity + 1)
        if (item.kind === 'speed') p.speed = Math.min(5, p.speed + 1)
        if (item.kind === 'kick') p.kick = true
        if (item.kind === 'glove') p.glove = true
        return false
      })
      s.players.forEach((p) => {
        if (p.invulnerable > 0) p.invulnerable -= 0.05
        if (p.alive && p.invulnerable <= 0 && flaming(s, p.x, p.y)) p.alive = false
      })
      const alive = s.players.filter((p) => p.alive)
      setAliveCount(alive.length)
      setTimeLeft(Math.ceil(s.remaining))
      if (alive.length <= 1 || s.remaining <= 0) {
        const champion = alive.length === 1 ? alive[0] : null
        if (champion) setScores((prev) => prev.map((v, i) => (i === champion.id ? v + 1 : v)))
        setWinner(champion?.name ?? 'EMPATE')
        setMode('over')
      }
    }, 50)
    return () => window.clearInterval(timer)
  }, [mode])
  useEffect(() => {
    const canvas = canvasRef.current,
      ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let raf = 0
    const draw = () => {
      const s = stateRef.current
      ctx.fillStyle = '#294f32'
      ctx.fillRect(0, 0, WIDTH, HEIGHT)
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const px = x * TILE,
            py = y * TILE
          ctx.fillStyle = (x + y) % 2 ? '#4e914c' : '#438342'
          ctx.fillRect(px, py, TILE, TILE)
          ctx.fillStyle = '#ffffff0b'
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4)
          if (s.map[y][x] === 'wall') {
            ctx.fillStyle = '#687c83'
            ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2)
            ctx.fillStyle = '#9aa9a9'
            ctx.fillRect(px + 3, py + 3, TILE - 6, 7)
            ctx.fillStyle = '#394d56'
            ctx.fillRect(px + 4, py + 12, TILE - 8, TILE - 15)
            ctx.strokeStyle = '#273b43'
            ctx.lineWidth = 2
            ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6)
          } else if (s.map[y][x] === 'crate') {
            ctx.fillStyle = '#b8753d'
            ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6)
            ctx.fillStyle = '#e4a65c'
            ctx.fillRect(px + 6, py + 6, TILE - 12, 5)
            ctx.fillRect(px + 6, py + TILE - 11, TILE - 12, 5)
            ctx.strokeStyle = '#784426'
            ctx.lineWidth = 3
            ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10)
            ctx.beginPath()
            ctx.moveTo(px + 8, py + 8)
            ctx.lineTo(px + TILE - 8, py + TILE - 8)
            ctx.moveTo(px + TILE - 8, py + 8)
            ctx.lineTo(px + 8, py + TILE - 8)
            ctx.stroke()
          }
        }
      s.items.forEach((item) => {
        const cx = (item.x + 0.5) * TILE,
          cy = (item.y + 0.5) * TILE,
          symbols: Record<Power, string> = {
            fire: 'F',
            bomb: 'B',
            speed: 'S',
            kick: 'K',
            glove: 'G',
          }
        ctx.fillStyle = '#fff4c8'
        ctx.fillRect(cx - 10, cy - 10, 20, 20)
        ctx.strokeStyle = '#74451f'
        ctx.lineWidth = 2
        ctx.strokeRect(cx - 10, cy - 10, 20, 20)
        ctx.fillStyle = '#b13d2d'
        ctx.font = 'bold 14px monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(symbols[item.kind], cx, cy + 1)
      })
      s.bombs.forEach((b) => {
        const cx = (b.x + 0.5) * TILE,
          cy = (b.y + 0.5) * TILE
        ctx.fillStyle = '#11151a'
        ctx.beginPath()
        ctx.arc(cx, cy + 2, 14, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#6d7880'
        ctx.beginPath()
        ctx.arc(cx - 5, cy - 5, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#ffca62'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(cx + 3, cy - 12)
        ctx.lineTo(cx + 8, cy - 18)
        ctx.stroke()
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 8px monospace'
        ctx.textAlign = 'center'
        ctx.fillText(
          b.fusion > 1 ? 'D'.repeat(b.fusion - 1) : Math.max(0, b.fuse).toFixed(1),
          cx,
          cy + 5,
        )
      })
      s.flames.forEach((f) => {
        const px = f.x * TILE,
          py = f.y * TILE
        ctx.fillStyle = '#ff9d28'
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4)
        ctx.fillStyle = '#fff3a1'
        ctx.fillRect(px + 10, py + 10, TILE - 20, TILE - 20)
      })
      s.players.forEach((p) => {
        if (!p.alive) return
        const cx = (p.x + 0.5) * TILE,
          cy = (p.y + 0.5) * TILE
        if (p.invulnerable > 0 && Math.floor(s.elapsed * 12) % 2 === 0) return
        ctx.fillStyle = '#14202a'
        ctx.beginPath()
        ctx.ellipse(cx, cy + 13, 12, 5, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = p.color
        ctx.strokeStyle = '#18212c'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.roundRect(cx - 12, cy - 13, 24, 25, 7)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = p.id === 1 ? '#aeb9c9' : '#fff'
        ctx.beginPath()
        ctx.roundRect(cx - 13, cy - 15, 26, 13, 7)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#18212c'
        ctx.fillRect(cx - 7, cy - 8, 4, 5)
        ctx.fillRect(cx + 3, cy - 8, 4, 5)
        ctx.fillStyle = '#fff'
        ctx.fillRect(cx - 8, cy + 4, 16, 3)
        ctx.fillStyle = '#18212c'
        ctx.font = 'bold 8px monospace'
        ctx.textAlign = 'center'
        ctx.fillText('P' + (p.id + 1), cx, cy + 25)
      })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])
  const clock =
    Math.floor(timeLeft / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    (timeLeft % 60).toString().padStart(2, '0')
  return (
    <section className="arcade-game bomber-game">
      <header className="game-toolbar">
        <div>
          <span className="eyebrow">BATTLE GAME / SUPER BOMBER STYLE</span>
          <h2>BOMBER ARENA</h2>
        </div>
        <div className="game-scores">
          <span>
            TEMPO <b>{clock}</b>
          </span>
          <span>
            VIVOS <b>{aliveCount}</b>
          </span>
        </div>
      </header>
      <div className="bomber-stage">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Arena de batalha Bomberman para até quatro jogadores"
        />
        {mode !== 'playing' && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">{mode === 'over' ? 'FIM DA RODADA' : 'BATTLE GAME'}</span>
              <h3>
                {mode === 'over'
                  ? winner === 'EMPATE'
                    ? 'Tempo esgotado!'
                    : winner + ' venceu!'
                  : 'Prepare as bombas!'}
              </h3>
              <p>
                {mode === 'over'
                  ? 'A vitória vale um ponto. Prepare-se para a próxima rodada.'
                  : 'Destrua blocos, colete power-ups e encurrale os adversários. Cuidado: suas próprias explosões também eliminam você.'}
              </p>
              {mode === 'ready' && (
                <>
                  <label className="bomber-player-select">
                    JOGADORES{' '}
                    <select
                      value={playerCount}
                      onChange={(e) => setPlayerCount(Number(e.target.value))}
                    >
                      <option value={2}>2 jogadores</option>
                      <option value={3}>3 jogadores</option>
                      <option value={4}>4 jogadores</option>
                    </select>
                  </label>
                  <label className="bomber-player-select">
                    ARENA{' '}
                    <select value={stage} onChange={(e) => setStage(e.target.value as Stage)}>
                      {Object.entries(STAGE_NAMES).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {mode === 'over' && (
                <div className="bomber-round-scores">
                  {scores.slice(0, playerCount).map((score, i) => (
                    <span key={i}>
                      {NAMES[i]} <b>{score}</b>
                    </span>
                  ))}
                </div>
              )}
              <button
                className="button-primary"
                onClick={() => {
                  if (mode === 'paused') setMode('playing')
                  else if (mode === 'over') {
                    start()
                  } else start()
                }}
              >
                {mode === 'paused'
                  ? '▶ Continuar'
                  : mode === 'over'
                    ? '↻ Próxima rodada'
                    : '▶ Começar batalha'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="bomber-player-legend">
        {SPAWNS.slice(0, playerCount).map((_, i) => (
          <span key={i}>
            <i style={{ background: COLORS[i] }} />P{i + 1} · {NAMES[i]} <b>{scores[i]}</b>
          </span>
        ))}
      </div>
      <div className="game-controls mobile-only-controls bomber-controls">
        <FourWayTouchControls
          onUp={() => movePlayer(0, 0, -1)}
          onLeft={() => movePlayer(0, -1, 0)}
          onDown={() => movePlayer(0, 0, 1)}
          onRight={() => movePlayer(0, 1, 0)}
        />
        <button className="bomber-bomb" onClick={() => placeBomb(0)}>
          ✹ BOMBA
        </button>
      </div>
      <p className="game-help">
        P1: WASD + Espaço (Q: luva) · P2: setas + Enter (Shift: luva) · P3: IJKL + U (O: luva) · P4:
        teclado numérico (0: bomba, decimal: luva). Itens: Fogo, Bomba, Velocidade, Chute e Luva. P:
        pausar.
      </p>
      <button className="game-exit" onClick={onExit}>
        ← Voltar ao catálogo
      </button>
    </section>
  )
}
