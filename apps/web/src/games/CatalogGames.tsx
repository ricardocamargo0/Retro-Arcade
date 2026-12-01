/**
 * RESPONSABILIDADE: Jogos do catálogo agrupados. Contém as implementações de labirinto e Breakout com seus estados e regras.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { FourWayTouchControls, HorizontalTouchControls } from './GameTouchControls'

type Props = {
  game: 'maze-chaser' | 'breakout'
  onExit: () => void
  onScore?: (score: number) => void
}
type Mode = 'ready' | 'playing' | 'paused' | 'over' | 'won'
type Vec = { x: number; y: number }
type Ghost = { x: number; y: number; color: string; home: Vec; name: string; next?: Vec }
type Power = { x: number; y: number; type: 'wide' | 'slow' | 'multi' | 'laser'; life: number }
type Brick = { x: number; y: number; hp: number; color: string; power?: Power['type'] }

const MAZE = [
  '#####################',
  '#........#..........#',
  '#.###.##.#.##.###.#..#',
  '#o#....#...#....#...o#',
  '#.#.##.###.##.#.#.##.#',
  '#......#...#...#.....#',
  '###.##.#.#.#.#.##.###',
  '...#....#...#....#....',
  '##.#.####.#.####.#.##.',
  '#....#...#.#...#....#',
  '#.##.#.#.....#.#.##.#',
  '#o...#.#.###.#.#...o#',
  '###.##.#.....#.##.###',
  '#......###.###......#',
  '#.####..... .....####',
  '#....#.#.#####.#.....#',
  '##.#.#.#...#...#.#.#.##',
  '#..#...#...#...#...#..#',
  '#.#####.##.#.##.#####.#',
  '#.........#.........#',
  '#####################',
].map((row) => {
  const line = row.replaceAll(' ', '.').slice(0, 21)
  return '#' + line.slice(1, 20).padEnd(19, '.') + '#'
})

// A gaiola central é parte fixa do mapa: paredes laterais e traseira,
// com uma única saída no centro para os fantasmas.
for (let y = 8; y <= 11; y++) {
  const cells = [...MAZE[y]]
  for (let x = 8; x <= 12; x++) cells[x] = x === 8 || x === 12 || y === 8 || y === 11 ? '#' : '.'
  if (y === 8) cells[10] = '.'
  MAZE[y] = cells.join('')
}

const TILE = 24
const mazeWalls = (x: number, y: number) =>
  x < 0 || y < 0 || y >= MAZE.length || x >= 21 || MAZE[y]?.[x] === '#'
const isGhostCage = (x: number, y: number) => x >= 8 && x <= 12 && y >= 8 && y <= 11
const mazeNextStep = (start: Vec, target: Vec): Vec => {
  const sx = Math.max(0, Math.min(20, Math.round(start.x - 0.5))),
    sy = Math.max(0, Math.min(20, Math.round(start.y - 0.5)))
  const tx = Math.max(0, Math.min(20, Math.round(target.x - 0.5))),
    ty = Math.max(0, Math.min(20, Math.round(target.y - 0.5)))
  const queue: Vec[] = [{ x: sx, y: sy }],
    first = new Map<string, Vec>(),
    seen = new Set<string>([sx + ',' + sy])
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ]
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i],
      key = at.x + ',' + at.y
    if (at.x === tx && at.y === ty) return first.get(key) || { x: sx, y: sy }
    for (const dir of dirs) {
      const nx = at.x + dir.x,
        ny = at.y + dir.y,
        nk = nx + ',' + ny
      if (seen.has(nk) || mazeWalls(nx, ny)) continue
      seen.add(nk)
      first.set(nk, key === sx + ',' + sy ? { x: nx, y: ny } : first.get(key)!)
      queue.push({ x: nx, y: ny })
    }
  }
  return { x: sx, y: sy }
}
const initialBricks = (level: number): Brick[] => {
  const colors = ['#ff5d8f', '#ffad5b', '#ffe66d', '#63e6be', '#61c8ff']
  const result: Brick[] = []
  for (let row = 0; row < Math.min(5 + Math.floor(level / 2), 7); row++)
    for (let col = 0; col < 10; col++) {
      if ((row + col + level) % 7 === 0 && level > 1) continue
      result.push({
        x: 123 + col * 56,
        y: 62 + row * 27,
        hp: row < 2 && level > 1 ? 2 : 1,
        color: colors[row % colors.length],
        power:
          Math.random() < 0.22
            ? (['wide', 'slow', 'multi', 'laser'] as const)[Math.floor(Math.random() * 4)]
            : undefined,
      })
    }
  return result
}

export function CatalogGame({ game, onExit, onScore }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<any>(null)
  const keysRef = useRef<Record<string, boolean>>({})
  const [mode, setMode] = useState<Mode>('ready')
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)
  const [level, setLevel] = useState(1)
  const [powerLabel, setPowerLabel] = useState('')
  const [touchDir, setTouchDir] = useState<'left' | 'right' | null>(null)
  const isMaze = game === 'maze-chaser'

  const fresh = useCallback(() => {
    const dots = new Set<string>()
    MAZE.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if ((c === '.' || c === 'o') && !isGhostCage(x, y)) dots.add(x + ',' + y)
      }),
    )
    const s: any = {
      score: 0,
      lives: 3,
      level: 1,
      player: { x: 1.5, y: 1.5, dir: { x: 0, y: 0 }, want: { x: 0, y: 0 }, mouth: 0 },
      ghosts: [
        { x: 10.5, y: 9.5, color: '#ff4d6d', home: { x: 10.5, y: 9.5 }, name: 'Blinky' },
        { x: 9.5, y: 9.5, color: '#ff9de2', home: { x: 9.5, y: 9.5 }, name: 'Pinky' },
        { x: 11.5, y: 9.5, color: '#48d9ff', home: { x: 11.5, y: 9.5 }, name: 'Inky' },
        { x: 10.5, y: 10.5, color: '#ffad5b', home: { x: 10.5, y: 10.5 }, name: 'Clyde' },
      ],
      dots,
      power: 0,
      ghostCombo: 0,
      frightened: 0,
      elapsed: 0,
      bricks: initialBricks(1),
      balls: [{ x: 400, y: 500, vx: 3.1, vy: -4.1, r: 7 }],
      paddle: { x: 400, w: 104 },
      drops: [],
      wide: 0,
      slow: 0,
      laser: 0,
      lasers: [],
      shake: 0,
      particles: [],
    }
    stateRef.current = s
    setScore(0)
    setLives(3)
    setLevel(1)
    setPowerLabel('')
    setMode('playing')
  }, [])

  const start = useCallback(() => {
    if (mode === 'ready' || mode === 'over' || mode === 'won') fresh()
    else if (mode === 'paused') setMode('playing')
  }, [mode, fresh])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0,
      last = 0,
      acc = 0
    const drawMaze = (dt: number) => {
      const st = stateRef.current
      if (!st) return
      const w = 21,
        h = MAZE.length,
        p = st.player,
        speed = 7.2 * dt
      ctx.fillStyle = '#050713'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const px = x * TILE,
            py = y * TILE
          if (mazeWalls(x, y)) {
            ctx.fillStyle = '#101b52'
            ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2)
            ctx.strokeStyle = '#426dff'
            ctx.lineWidth = 1.5
            ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6)
          } else if (st.dots.has(x + ',' + y)) {
            const big = MAZE[y][x] === 'o'
            ctx.fillStyle = big ? '#fff1a8' : '#ffe7bd'
            ctx.shadowColor = big ? '#ffd36a' : '#fff'
            ctx.shadowBlur = big ? 13 : 4
            ctx.beginPath()
            ctx.arc(px + 12, py + 12, big ? 5 : 2.1, 0, Math.PI * 2)
            ctx.fill()
            ctx.shadowBlur = 0
          }
        }
      // Movimento contínuo: mantém a velocidade no corredor e só alinha
      // o personagem quando uma curva solicitada realmente pode acontecer.
      const tileX = Math.max(0, Math.min(20, Math.floor(p.x))),
        tileY = Math.max(0, Math.min(20, Math.floor(p.y)))
      const centerX = tileX + 0.5,
        centerY = tileY + 0.5
      const movingHorizontal = p.dir.x !== 0
      const nearCenterX = Math.abs(p.x - centerX) <= speed + 0.001
      const nearCenterY = Math.abs(p.y - centerY) <= speed + 0.001
      const wantsTurn = p.want.x !== p.dir.x || p.want.y !== p.dir.y
      if (wantsTurn) {
        const atIntersection = movingHorizontal
          ? nearCenterX && nearCenterY
          : nearCenterY && nearCenterX
        if (atIntersection && !mazeWalls(tileX + p.want.x, tileY + p.want.y)) {
          p.x = centerX
          p.y = centerY
          p.dir = { ...p.want }
        }
      }
      // Ao chegar ao centro da próxima casa, para suavemente antes da parede.
      if (p.dir.x !== 0 && nearCenterX && mazeWalls(tileX + p.dir.x, tileY)) {
        p.x = centerX
        p.dir = { x: 0, y: 0 }
      } else if (p.dir.y !== 0 && nearCenterY && mazeWalls(tileX, tileY + p.dir.y)) {
        p.y = centerY
        p.dir = { x: 0, y: 0 }
      }
      if (p.dir.x || p.dir.y) {
        p.x += p.dir.x * speed
        p.y += p.dir.y * speed
      }
      p.x = Math.max(0.5, Math.min(20.5, p.x))
      p.y = Math.max(0.5, Math.min(20.5, p.y))
      const pxTile = Math.round(p.x - 0.5),
        pyTile = Math.round(p.y - 0.5),
        dotKey = pxTile + ',' + pyTile
      if (st.dots.has(dotKey)) {
        st.dots.delete(dotKey)
        const big = MAZE[pyTile]?.[pxTile] === 'o'
        st.score += big ? 50 : 10
        if (big) {
          st.frightened = 8
          st.ghostCombo = 0
        }
      }
      p.mouth += dt * 12
      // Fantasmas usam busca de caminho no labirinto; assustados retornam à gaiola.
      const targets = [
        { x: p.x, y: p.y },
        { x: p.x + p.dir.x * 3, y: p.y + p.dir.y * 3 },
        { x: p.x + (p.x - st.ghosts[0].x), y: p.y + (p.y - st.ghosts[0].y) },
        { x: 10.5, y: 9.5 },
      ]
      st.ghosts.forEach((g: Ghost, i: number) => {
        let target = st.frightened > 0 ? { x: 10.5, y: 9.5 } : targets[i]
        if (mazeWalls(Math.round(target.x - 0.5), Math.round(target.y - 0.5)))
          target = { x: p.x, y: p.y }
        const tileX = Math.round(g.x - 0.5),
          tileY = Math.round(g.y - 0.5),
          cx = tileX + 0.5,
          cy = tileY + 0.5
        if (!g.next && Math.abs(g.x - cx) < 0.06 && Math.abs(g.y - cy) < 0.06) {
          const step = mazeNextStep(g, target)
          g.next = { x: step.x + 0.5, y: step.y + 0.5 }
        }
        if (g.next) {
          const dx = g.next.x - g.x,
            dy = g.next.y - g.y,
            dist = Math.hypot(dx, dy),
            travel = 2.35 * dt
          if (dist <= travel + 0.002) {
            g.x = g.next.x
            g.y = g.next.y
            g.next = undefined
          } else if (dist > 0) {
            g.x += (dx / dist) * travel
            g.y += (dy / dist) * travel
          }
        }
        g.x = Math.max(0.5, Math.min(20.5, g.x))
        g.y = Math.max(0.5, Math.min(20.5, g.y))
      })
      // Colisões são verificadas após o movimento, inclusive no modo vulnerável.
      st.ghosts.forEach((g: Ghost) => {
        if (Math.hypot(g.x - p.x, g.y - p.y) < 0.58) {
          if (st.frightened > 0) {
            st.ghostCombo++
            st.score += 200 * st.ghostCombo
            g.x = g.home.x
            g.y = g.home.y
            g.next = undefined
          } else {
            st.lives--
            setLives(st.lives)
            p.x = 1.5
            p.y = 1.5
            p.dir = { x: 0, y: 0 }
            p.want = { x: 0, y: 0 }
            st.ghosts.forEach((gh: Ghost) => {
              gh.x = gh.home.x
              gh.y = gh.home.y
              gh.next = undefined
            })
            if (st.lives <= 0) setMode('over')
          }
        }
      })
      st.frightened = Math.max(0, st.frightened - dt)
      ctx.save()
      ctx.translate(p.x * TILE, p.y * TILE)
      ctx.rotate(Math.atan2(p.dir.y, p.dir.x))
      const mouth = 0.18 + Math.abs(Math.sin(p.mouth)) * 0.32
      ctx.fillStyle = '#ffe34f'
      ctx.shadowColor = '#ffd43b'
      ctx.shadowBlur = 16
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 10, mouth, Math.PI * 2 - mouth)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      st.ghosts.forEach((g: Ghost) => {
        ctx.fillStyle = st.frightened > 0 ? '#4168ff' : g.color
        ctx.shadowColor = ctx.fillStyle
        ctx.shadowBlur = 10
        ctx.beginPath()
        ctx.arc(g.x * TILE, g.y * TILE, 9, Math.PI, 0)
        ctx.lineTo(g.x * TILE + 9, g.y * TILE + 9)
        ctx.lineTo(g.x * TILE + 4, g.y * TILE + 6)
        ctx.lineTo(g.x * TILE, g.y * TILE + 9)
        ctx.lineTo(g.x * TILE - 4, g.y * TILE + 6)
        ctx.lineTo(g.x * TILE - 9, g.y * TILE + 9)
        ctx.closePath()
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.fillStyle = 'white'
        ctx.beginPath()
        ctx.arc(g.x * TILE - 3, g.y * TILE - 2, 2.5, 0, 7)
        ctx.arc(g.x * TILE + 3, g.y * TILE - 2, 2.5, 0, 7)
        ctx.fill()
      })
      if (st.dots.size === 0) {
        st.level++
        setLevel(st.level)
        st.dots = new Set()
        MAZE.forEach((row, y) =>
          [...row].forEach((c, x) => {
            if ((c === '.' || c === 'o') && !isGhostCage(x, y)) st.dots.add(x + ',' + y)
          }),
        )
        p.x = 1.5
        p.y = 1.5
        p.dir = { x: 0, y: 0 }
        p.want = { x: 0, y: 0 }
        st.ghosts.forEach((g: Ghost) => {
          g.x = g.home.x
          g.y = g.home.y
          g.next = undefined
        })
        st.frightened = 0
        st.ghostCombo = 0
      }
    }
    const drawBreakout = (dt: number) => {
      const st = stateRef.current
      if (!st) return
      const W = 800,
        H = 560
      ctx.fillStyle = '#070a17'
      ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = '#ffffff0b'
      ctx.lineWidth = 1
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, H)
        ctx.stroke()
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(W, y)
        ctx.stroke()
      }
      const paddle = st.paddle,
        move =
          (keysRef.current.ArrowLeft || keysRef.current.a ? -1 : 0) +
          (keysRef.current.ArrowRight || keysRef.current.d ? 1 : 0) +
          (touchDir === 'left' ? -1 : touchDir === 'right' ? 1 : 0)
      paddle.x = Math.max(
        paddle.w / 2 + 8,
        Math.min(W - paddle.w / 2 - 8, paddle.x + move * 520 * dt),
      )
      if (st.wide > 0) st.wide -= dt
      if (st.slow > 0) st.slow -= dt
      if (st.laser > 0) st.laser -= dt
      paddle.w = st.wide > 0 ? 160 : 104
      st.balls.forEach((b: any) => {
        const slow = st.slow > 0 ? 0.68 : 1
        b.x += b.vx * dt * 60 * slow
        b.y += b.vy * dt * 60 * slow
        if (b.x < b.r || b.x > W - b.r) b.vx *= -1
        if (b.y < b.r) b.vy = Math.abs(b.vy)
        if (
          b.vy > 0 &&
          b.y + b.r >= H - 48 &&
          b.y < H - 35 &&
          Math.abs(b.x - paddle.x) < paddle.w / 2 + 7
        ) {
          const hit = (b.x - paddle.x) / (paddle.w / 2)
          b.vx = hit * 5.5
          b.vy = -Math.sqrt(Math.max(8, Math.hypot(b.vx, b.vy) ** 2 - b.vx ** 2))
          b.y = H - 49
        }
        st.bricks.forEach((brick: Brick) => {
          if (
            b.x + b.r > brick.x &&
            b.x - b.r < brick.x + 50 &&
            b.y + b.r > brick.y &&
            b.y - b.r < brick.y + 19
          ) {
            brick.hp--
            b.vy *= -1
            st.score += brick.hp ? 5 : 20
            if (brick.hp <= 0) {
              if (brick.power)
                st.drops.push({ x: brick.x + 25, y: brick.y, type: brick.power, life: 9 })
              st.bricks.splice(st.bricks.indexOf(brick), 1)
            }
          }
        })
      })
      st.balls = st.balls.filter((b: any) => b.y < H + 20)
      if (!st.balls.length) {
        st.lives--
        setLives(st.lives)
        if (st.lives <= 0) setMode('over')
        else st.balls = [{ x: paddle.x, y: H - 58, vx: 2.8, vy: -4.4, r: 7 }]
      }
      st.drops = st.drops.filter((d: Power) => {
        d.y += 130 * dt
        d.life -= dt
        if (d.y > H - 55 && d.y < H - 25 && Math.abs(d.x - paddle.x) < paddle.w / 2) {
          if (d.type === 'wide') st.wide = 12
          if (d.type === 'slow') st.slow = 9
          if (d.type === 'laser') st.laser = 8
          if (d.type === 'multi') st.balls.push(...st.balls.map((b: any) => ({ ...b, vx: -b.vx })))
          setPowerLabel(
            (
              {
                wide: 'PLATAFORMA AMPLIADA',
                slow: 'BOLA LENTA',
                laser: 'CANHÃO LASER',
                multi: 'MULTIBOLA',
              } as any
            )[d.type],
          )
          return false
        }
        return d.life > 0
      })
      if (st.laser > 0 && keysRef.current[' ']) {
        st.lasers.push(
          { x: paddle.x - 25, y: H - 54, life: 0.5 },
          { x: paddle.x + 25, y: H - 54, life: 0.5 },
        )
      }
      st.lasers = st.lasers.filter((l: any) => {
        l.y -= dt * 520
        l.life -= dt
        const hit = st.bricks.find(
          (br: Brick) => l.x > br.x && l.x < br.x + 50 && l.y > br.y && l.y < br.y + 19,
        )
        if (hit) {
          hit.hp--
          st.score += 10
          if (hit.hp <= 0) st.bricks.splice(st.bricks.indexOf(hit), 1)
          return false
        }
        ctx.fillStyle = '#ffec6e'
        ctx.fillRect(l.x - 2, l.y, 4, 13)
        return l.life > 0 && l.y > 0
      })
      st.bricks.forEach((br: Brick) => {
        ctx.fillStyle = br.color
        ctx.shadowColor = br.color
        ctx.shadowBlur = br.hp > 1 ? 15 : 7
        ctx.beginPath()
        ctx.roundRect(br.x, br.y, 50, 19, 5)
        ctx.fill()
        ctx.shadowBlur = 0
        if (br.hp > 1) {
          ctx.fillStyle = '#fff'
          ctx.fillRect(br.x + 20, br.y + 8, 10, 3)
        }
      })
      st.drops.forEach((d: Power) => {
        ctx.fillStyle = (
          { wide: '#6ee7ff', slow: '#a78bfa', multi: '#ff8cba', laser: '#ffe66d' } as any
        )[d.type]
        ctx.beginPath()
        ctx.arc(d.x, d.y, 10, 0, 7)
        ctx.fill()
        ctx.fillStyle = '#101321'
        ctx.font = 'bold 12px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(
          ({ wide: '↔', slow: '❄', multi: '✦', laser: '⚡' } as any)[d.type],
          d.x,
          d.y + 4,
        )
      })
      ctx.fillStyle = '#54e7ff'
      ctx.shadowColor = '#54e7ff'
      ctx.shadowBlur = 18
      ctx.beginPath()
      ctx.roundRect(paddle.x - paddle.w / 2, H - 43, paddle.w, 13, 7)
      ctx.fill()
      ctx.shadowBlur = 0
      st.balls.forEach((b: any) => {
        ctx.fillStyle = '#fff'
        ctx.shadowColor = '#8cecff'
        ctx.shadowBlur = 16
        ctx.beginPath()
        ctx.arc(b.x, b.y, b.r, 0, 7)
        ctx.fill()
        ctx.shadowBlur = 0
      })
      if (!st.bricks.length) {
        st.level++
        setLevel(st.level)
        st.bricks = initialBricks(st.level)
        st.balls = [{ x: paddle.x, y: H - 58, vx: 3 + st.level * 0.2, vy: -4.5, r: 7 }]
      }
    }
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (!last) last = now
      const dt = Math.min((now - last) / 1000, 0.04)
      last = now
      if (mode !== 'playing') return
      acc += dt
      if (isMaze) {
        drawMaze(dt)
      } else {
        drawBreakout(dt)
      }
      const st = stateRef.current
      if (st) {
        setScore((old: number) => (old === st.score ? old : st.score))
        if (st.lives !== lives) setLives(st.lives)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [mode, isMaze, touchDir, lives])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      keysRef.current[k] = true
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault()
      if (isMaze) {
        const dirs: any = {
          arrowup: { x: 0, y: -1 },
          w: { x: 0, y: -1 },
          arrowdown: { x: 0, y: 1 },
          s: { x: 0, y: 1 },
          arrowleft: { x: -1, y: 0 },
          a: { x: -1, y: 0 },
          arrowright: { x: 1, y: 0 },
          d: { x: 1, y: 0 },
        }
        if (dirs[k] && stateRef.current) stateRef.current.player.want = dirs[k]
      } else if (k === 'escape') setMode((m) => (m === 'playing' ? 'paused' : 'playing'))
    }
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [isMaze])
  useEffect(() => {
    if (mode === 'over' || mode === 'won') onScore?.(score)
  }, [mode, score, onScore])

  return (
    <section className="arcade-game catalog-game catalog-polished">
      <header className="game-toolbar">
        <div>
          <span className="eyebrow">
            RETRO ARCADE / {isMaze ? 'PAC-MAN CLASSIC' : 'BLOCK BREAKER'}
          </span>
          <h2>{isMaze ? 'PAC-MAN' : 'BLOCK BREAKER'}</h2>
        </div>
        <div className="game-scores">
          <span>
            PONTOS <b>{score.toLocaleString('pt-BR')}</b>
          </span>
          <span>
            FASE <b>{level}</b>
          </span>
          <span>
            VIDAS <b>{'♥'.repeat(Math.max(0, lives))}</b>
          </span>
        </div>
      </header>
      <div className={isMaze ? 'pacman-stage' : 'block-stage'}>
        <canvas
          ref={canvasRef}
          width={isMaze ? MAZE[0].length * TILE : 800}
          height={isMaze ? MAZE.length * TILE : 560}
          aria-label={isMaze ? 'Labirinto Pac-Man' : 'Jogo Block Breaker'}
        />
        {mode !== 'playing' && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">
                {mode === 'over'
                  ? 'FIM DE JOGO'
                  : mode === 'won'
                    ? 'VITÓRIA'
                    : mode === 'paused'
                      ? 'PAUSADO'
                      : 'RETRO ARCADE'}
              </span>
              <h3>
                {mode === 'over'
                  ? 'Boa tentativa!'
                  : mode === 'won'
                    ? 'Você venceu!'
                    : mode === 'paused'
                      ? 'Respire.'
                      : isMaze
                        ? 'Pronto, Pac-Man?'
                        : 'Prepare-se!'}
              </h3>
              <p>
                {isMaze
                  ? 'Use as setas ou WASD para movimentar.'
                  : 'Use ← → ou A/D para controlar a plataforma.'}
              </p>
              <button className="button-primary" onClick={start}>
                {mode === 'paused'
                  ? '▶ Continuar'
                  : mode === 'over'
                    ? '↻ Tentar novamente'
                    : '▶ Jogar'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="game-controls mobile-only-controls">
        {isMaze ? (
          <FourWayTouchControls
            onUp={() => {
              if (stateRef.current) stateRef.current.player.want = { x: 0, y: -1 }
            }}
            onLeft={() => {
              if (stateRef.current) stateRef.current.player.want = { x: -1, y: 0 }
            }}
            onDown={() => {
              if (stateRef.current) stateRef.current.player.want = { x: 0, y: 1 }
            }}
            onRight={() => {
              if (stateRef.current) stateRef.current.player.want = { x: 1, y: 0 }
            }}
          />
        ) : (
          <>
            <HorizontalTouchControls
              onLeftDown={() => setTouchDir('left')}
              onRightDown={() => setTouchDir('right')}
              onRelease={() => setTouchDir(null)}
            />
            <div className="control-actions">
              <button onClick={() => setMode((m) => (m === 'playing' ? 'paused' : 'playing'))}>
                Ⅱ PAUSAR
              </button>
            </div>
          </>
        )}
      </div>
      {powerLabel && <p className="game-power-label">✦ {powerLabel}</p>}
      <p className="game-help">
        {isMaze
          ? 'Colete todas as bolinhas. Os pontos grandes deixam os quatro fantasmas vulneráveis por alguns segundos. Cada fantasma tem uma estratégia própria.'
          : 'Destrua todos os blocos e avance de fase. Pegue os itens que caem: plataforma ampliada, bola lenta, multibola e laser.'}
      </p>
      <button className="game-exit" onClick={onExit}>
        ← Voltar ao catálogo
      </button>
    </section>
  )
}
