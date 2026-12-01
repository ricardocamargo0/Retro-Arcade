/**
 * RESPONSABILIDADE: Jogos de tiro. Compartilha o ciclo de jogo e implementa as variantes Space Invaders e Asteroids.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { HorizontalTouchControls } from './GameTouchControls'

type ShooterKind = 'space-invaders' | 'asteroids'
type Shot = { x: number; y: number; vx: number; vy: number; life: number }
type Invader = { x: number; y: number; alive: boolean; row: number }
type Rock = { x: number; y: number; vx: number; vy: number; r: number; spin: number; angle: number }
type ShooterState = {
  score: number
  lives: number
  level: number
  elapsed: number
  uiElapsed: number
  playerX: number
  playerY: number
  direction: number
  cooldown: number
  enemies: Invader[]
  enemyShots: Shot[]
  shots: Shot[]
  enemySpeed: number
  enemyFire: number
  shipX: number
  shipY: number
  shipVX: number
  shipVY: number
  angle: number
  rocks: Rock[]
  invulnerable: number
}
const W = 800
const H = 600
const makeInvaders = (): Invader[] =>
  Array.from({ length: 5 }, (_, row) =>
    Array.from({ length: 10 }, (_, col) => ({
      x: 112 + col * 58,
      y: 86 + row * 43,
      alive: true,
      row,
    })),
  ).flat()
const makeRocks = (level: number): Rock[] =>
  Array.from({ length: Math.min(4 + level, 10) }, () => {
    const angle = Math.random() * Math.PI * 2
    const speed = 30 + Math.random() * 45 + level * 4
    return {
      x: 80 + Math.random() * 640,
      y: 55 + Math.random() * 490,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 30 + Math.random() * 10,
      spin: (Math.random() - 0.5) * 1.8,
      angle: Math.random() * 6,
    }
  })
const freshState = (kind: ShooterKind): ShooterState => ({
  score: 0,
  lives: 3,
  level: 1,
  elapsed: 0,
  uiElapsed: 0,
  playerX: 400,
  playerY: 535,
  direction: 1,
  cooldown: 0,
  enemies: kind === 'space-invaders' ? makeInvaders() : [],
  enemyShots: [],
  shots: [],
  enemySpeed: 24,
  enemyFire: 1,
  shipX: W / 2,
  shipY: H / 2,
  shipVX: 0,
  shipVY: 0,
  angle: -Math.PI / 2,
  rocks: kind === 'asteroids' ? makeRocks(1) : [],
  invulnerable: 0,
})
const wrap = (value: number, max: number) => (value + max) % max
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y)

export function ShooterGame({ kind, onExit }: { kind: ShooterKind; onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<ShooterState>(freshState(kind))
  const keysRef = useRef<Record<string, boolean>>({})
  const [mode, setMode] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready')
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)
  const [level, setLevel] = useState(1)
  const [touchDir, setTouchDir] = useState<'left' | 'right' | null>(null)
  const [touchFire, setTouchFire] = useState(false)
  const isInvaders = kind === 'space-invaders'

  const start = useCallback(() => {
    stateRef.current = freshState(kind)
    setScore(0)
    setLives(3)
    setLevel(1)
    setMode('playing')
  }, [kind])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (['arrowleft', 'arrowright', 'arrowup', ' ', 'a', 'd', 'w'].includes(key))
        event.preventDefault()
      keysRef.current[key] = true
      if (key === 'escape' || key === 'p')
        setMode((value) =>
          value === 'playing' ? 'paused' : value === 'paused' ? 'playing' : value,
        )
    }
    const up = (event: KeyboardEvent) => {
      keysRef.current[event.key.toLowerCase()] = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  useEffect(() => {
    if (mode !== 'playing') return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let raf = 0
    let last = 0
    const drawSpace = (st: ShooterState, dt: number) => {
      const move =
        (keysRef.current.arrowleft || keysRef.current.a ? -1 : 0) +
        (keysRef.current.arrowright || keysRef.current.d ? 1 : 0) +
        (touchDir === 'left' ? -1 : touchDir === 'right' ? 1 : 0)
      st.playerX = Math.max(32, Math.min(W - 32, st.playerX + move * 340 * dt))
      st.cooldown -= dt
      if ((keysRef.current[' '] || touchFire) && st.cooldown <= 0) {
        st.shots.push({ x: st.playerX, y: st.playerY - 18, vx: 0, vy: -520, life: 1.4 })
        st.cooldown = 0.24
      }
      st.shots = st.shots.filter((shot) => {
        shot.y += shot.vy * dt
        shot.life -= dt
        return shot.life > 0 && shot.y > -10
      })
      st.enemyShots = st.enemyShots.filter((shot) => {
        shot.y += shot.vy * dt
        shot.life -= dt
        return shot.life > 0 && shot.y < H + 12
      })
      const living = st.enemies.filter((enemy) => enemy.alive)
      if (living.length) {
        const minX = Math.min(...living.map((enemy) => enemy.x))
        const maxX = Math.max(...living.map((enemy) => enemy.x))
        if (
          minX + st.direction * st.enemySpeed * dt < 26 ||
          maxX + st.direction * st.enemySpeed * dt > W - 26
        ) {
          st.direction *= -1
          st.enemies.forEach((enemy) => {
            if (enemy.alive) enemy.y += 18
          })
          st.enemySpeed += 3
        } else
          st.enemies.forEach((enemy) => {
            if (enemy.alive) enemy.x += st.direction * st.enemySpeed * dt
          })
      }
      st.enemyFire -= dt
      if (st.enemyFire <= 0 && living.length) {
        const shooter = living[Math.floor(Math.random() * living.length)]
        st.enemyShots.push({
          x: shooter.x,
          y: shooter.y + 14,
          vx: 0,
          vy: 190 + st.level * 12,
          life: 4,
        })
        st.enemyFire = Math.max(0.35, 1.25 - st.level * 0.06) + Math.random() * 0.7
      }
      st.shots.forEach((shot) => {
        const hit = st.enemies.find(
          (enemy) =>
            enemy.alive && Math.abs(shot.x - enemy.x) < 19 && Math.abs(shot.y - enemy.y) < 16,
        )
        if (hit) {
          hit.alive = false
          shot.life = 0
          st.score += (5 - hit.row) * 10
        }
      })
      st.shots = st.shots.filter((shot) => shot.life > 0)
      if (st.invulnerable > 0) st.invulnerable -= dt
      const hitPlayer = st.enemyShots.some(
        (shot) => distance({ x: shot.x, y: shot.y }, { x: st.playerX, y: st.playerY }) < 22,
      )
      const reached = living.some((enemy) => enemy.y > st.playerY - 35)
      if ((hitPlayer || reached) && st.invulnerable <= 0) {
        if (hitPlayer)
          st.enemyShots = st.enemyShots.filter(
            (shot) => distance({ x: shot.x, y: shot.y }, { x: st.playerX, y: st.playerY }) >= 22,
          )
        st.lives--
        st.invulnerable = 1.3
        st.playerX = W / 2
        if (st.lives <= 0 || reached) setMode('over')
      }
      if (!living.length) {
        st.level++
        st.enemies = makeInvaders()
        st.enemySpeed = 24 + st.level * 5
        st.enemyShots = []
      }
    }
    const drawAsteroids = (st: ShooterState, dt: number) => {
      const left = keysRef.current.arrowleft || keysRef.current.a || touchDir === 'left'
      const right = keysRef.current.arrowright || keysRef.current.d || touchDir === 'right'
      const thrust = keysRef.current.arrowup || keysRef.current.w
      if (left) st.angle -= 3.7 * dt
      if (right) st.angle += 3.7 * dt
      if (thrust) {
        st.shipVX += Math.cos(st.angle) * 210 * dt
        st.shipVY += Math.sin(st.angle) * 210 * dt
      }
      st.shipVX *= Math.pow(0.985, dt * 60)
      st.shipVY *= Math.pow(0.985, dt * 60)
      st.shipX = wrap(st.shipX + st.shipVX * dt, W)
      st.shipY = wrap(st.shipY + st.shipVY * dt, H)
      st.cooldown -= dt
      if ((keysRef.current[' '] || touchFire) && st.cooldown <= 0) {
        st.shots.push({
          x: st.shipX + Math.cos(st.angle) * 18,
          y: st.shipY + Math.sin(st.angle) * 18,
          vx: st.shipVX + Math.cos(st.angle) * 470,
          vy: st.shipVY + Math.sin(st.angle) * 470,
          life: 1.15,
        })
        st.cooldown = 0.2
      }
      st.shots = st.shots.filter((shot) => {
        shot.x = wrap(shot.x + shot.vx * dt, W)
        shot.y = wrap(shot.y + shot.vy * dt, H)
        shot.life -= dt
        return shot.life > 0
      })
      st.rocks.forEach((rock) => {
        rock.x = wrap(rock.x + rock.vx * dt, W)
        rock.y = wrap(rock.y + rock.vy * dt, H)
        rock.angle += rock.spin * dt
      })
      const fragments: Rock[] = []
      st.shots.forEach((shot) => {
        const index = st.rocks.findIndex((rock) => distance(shot, rock) < rock.r)
        if (index >= 0) {
          const [rock] = st.rocks.splice(index, 1)
          shot.life = 0
          st.score += rock.r > 24 ? 20 : 50
          if (rock.r > 24)
            for (let n = 0; n < 2; n++) {
              const a = Math.random() * Math.PI * 2
              fragments.push({
                x: rock.x,
                y: rock.y,
                vx: Math.cos(a) * 95,
                vy: Math.sin(a) * 95,
                r: rock.r * 0.58,
                spin: (Math.random() - 0.5) * 3,
                angle: 0,
              })
            }
        }
      })
      st.shots = st.shots.filter((shot) => shot.life > 0)
      st.rocks.push(...fragments)
      if (st.invulnerable > 0) st.invulnerable -= dt
      const collision = st.rocks.some(
        (rock) => distance({ x: st.shipX, y: st.shipY }, rock) < rock.r + 12,
      )
      if (collision && st.invulnerable <= 0) {
        st.lives--
        st.shipX = W / 2
        st.shipY = H / 2
        st.shipVX = 0
        st.shipVY = 0
        st.invulnerable = 1.8
        if (st.lives <= 0) setMode('over')
      }
      if (!st.rocks.length) {
        st.level++
        st.rocks = makeRocks(st.level)
      }
    }
    const render = (now: number) => {
      raf = requestAnimationFrame(render)
      if (!last) last = now
      const dt = Math.min((now - last) / 1000, 0.04)
      last = now
      const st = stateRef.current
      st.elapsed += dt
      st.uiElapsed += dt
      ctx.fillStyle = '#050817'
      ctx.fillRect(0, 0, W, H)
      for (let i = 0; i < 65; i++) {
        const x = (i * 137 + 31) % W,
          y = (i * 89 + 17) % H
        ctx.fillStyle = i % 4 === 0 ? '#7186c9' : '#ffffff55'
        ctx.fillRect(x, y, 2, 2)
      }
      if (isInvaders) drawSpace(st, dt)
      else drawAsteroids(st, dt)
      if (isInvaders) {
        st.enemies.forEach((enemy) => {
          if (!enemy.alive) return
          ctx.fillStyle = ['#7cf58b', '#70e5ff', '#d69cff', '#ffb76e', '#ff6d9d'][enemy.row]
          ctx.shadowColor = ctx.fillStyle
          ctx.shadowBlur = 10
          ctx.fillRect(enemy.x - 14, enemy.y - 8, 28, 16)
          ctx.fillRect(enemy.x - 19, enemy.y - 2, 6, 8)
          ctx.fillRect(enemy.x + 13, enemy.y - 2, 6, 8)
          ctx.fillStyle = '#081020'
          ctx.fillRect(enemy.x - 7, enemy.y - 3, 4, 4)
          ctx.fillRect(enemy.x + 4, enemy.y - 3, 4, 4)
          ctx.shadowBlur = 0
        })
        ctx.fillStyle = '#64f5ff'
        ctx.shadowColor = '#64f5ff'
        ctx.shadowBlur = 16
        ctx.beginPath()
        ctx.moveTo(st.playerX, st.playerY - 18)
        ctx.lineTo(st.playerX - 20, st.playerY + 13)
        ctx.lineTo(st.playerX + 20, st.playerY + 13)
        ctx.closePath()
        ctx.fill()
        ctx.shadowBlur = 0
        st.enemyShots.forEach((shot) => {
          ctx.fillStyle = '#ff658f'
          ctx.fillRect(shot.x - 2, shot.y - 7, 4, 14)
        })
      } else {
        st.rocks.forEach((rock) => {
          ctx.save()
          ctx.translate(rock.x, rock.y)
          ctx.rotate(rock.angle)
          ctx.strokeStyle = '#a7b5e7'
          ctx.lineWidth = 2
          ctx.shadowColor = '#839aff'
          ctx.shadowBlur = 8
          ctx.beginPath()
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5,
              r = rock.r * (0.82 + (i % 3) * 0.08)
            const x = Math.cos(a) * r,
              y = Math.sin(a) * r
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.closePath()
          ctx.stroke()
          ctx.restore()
        })
        if (st.invulnerable <= 0 || Math.floor(st.elapsed * 12) % 2 === 0) {
          ctx.save()
          ctx.translate(st.shipX, st.shipY)
          ctx.rotate(st.angle)
          ctx.strokeStyle = '#64f5ff'
          ctx.lineWidth = 2.5
          ctx.shadowColor = '#64f5ff'
          ctx.shadowBlur = 13
          ctx.beginPath()
          ctx.moveTo(19, 0)
          ctx.lineTo(-13, -12)
          ctx.lineTo(-8, 0)
          ctx.lineTo(-13, 12)
          ctx.closePath()
          ctx.stroke()
          if (thrustActive(keysRef.current)) {
            ctx.strokeStyle = '#ffad61'
            ctx.beginPath()
            ctx.moveTo(-9, -5)
            ctx.lineTo(-21, 0)
            ctx.lineTo(-9, 5)
            ctx.stroke()
          }
          ctx.restore()
        }
      }
      st.shots.forEach((shot) => {
        ctx.fillStyle = '#fff3a3'
        ctx.shadowColor = '#ffe66d'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.arc(shot.x, shot.y, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
      })
      ctx.fillStyle = '#e9efff'
      ctx.font = 'bold 13px sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(isInvaders ? 'DEFENDA A TERRA' : 'SOBREVIVA AO CAMPO DE ASTEROIDES', 18, 24)
      if (st.uiElapsed > 0.1) {
        setScore(st.score)
        setLives(st.lives)
        setLevel(st.level)
        st.uiElapsed = 0
      }
    }
    raf = requestAnimationFrame(render)
    return () => cancelAnimationFrame(raf)
  }, [isInvaders, mode, touchDir, touchFire])

  return (
    <section className="arcade-game shooter-game">
      <header className="game-toolbar">
        <div>
          <span className="eyebrow">
            RETRO ARCADE / {isInvaders ? 'SPACE DEFENSE' : 'DEEP SPACE'}
          </span>
          <h2>{isInvaders ? 'SPACE INVADERS' : 'ASTEROIDS'}</h2>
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
      <div className="shooter-stage">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          aria-label={isInvaders ? 'Campo de batalha Space Invaders' : 'Campo de asteroides'}
        />
        {mode !== 'playing' && (
          <div className="game-overlay">
            <div className="overlay-panel">
              <span className="eyebrow">
                {mode === 'over' ? 'FIM DE JOGO' : mode === 'paused' ? 'PAUSADO' : 'RETRO ARCADE'}
              </span>
              <h3>
                {mode === 'over'
                  ? 'Sua nave precisa de reparos.'
                  : mode === 'paused'
                    ? 'Pausa estratégica.'
                    : isInvaders
                      ? 'A Terra conta com você!'
                      : 'Prepare sua nave, piloto!'}
              </h3>
              <p>
                {isInvaders
                  ? 'Destrua as ondas alienígenas e desvie dos disparos.'
                  : 'Gire, acelere e destrua os asteroides antes que atinjam sua nave.'}
              </p>
              <button
                className="button-primary"
                onClick={() => (mode === 'paused' ? setMode('playing') : start())}
              >
                {mode === 'paused'
                  ? '▶ Continuar'
                  : mode === 'over'
                    ? '↻ Jogar novamente'
                    : '▶ Iniciar missão'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="game-controls mobile-only-controls shooter-controls">
        <HorizontalTouchControls
          onLeftDown={() => setTouchDir('left')}
          onRightDown={() => setTouchDir('right')}
          onRelease={() => setTouchDir(null)}
        />
        <button
          className="shooter-fire"
          onPointerDown={() => setTouchFire(true)}
          onPointerUp={() => setTouchFire(false)}
          onPointerLeave={() => setTouchFire(false)}
          onPointerCancel={() => setTouchFire(false)}
        >
          ✦ ATIRAR
        </button>
        {!isInvaders && (
          <button
            onClick={() => {
              keysRef.current.arrowup = true
              window.setTimeout(() => {
                keysRef.current.arrowup = false
              }, 180)
            }}
          >
            ▲ ACELERAR
          </button>
        )}
      </div>
      <p className="game-help">
        {isInvaders
          ? '← → ou A/D para mover; Espaço para atirar.'
          : '← → girar; ↑ acelerar; Espaço atirar.'}{' '}
        P ou Esc pausa a missão.
      </p>
      <button className="game-exit" onClick={onExit}>
        ← Voltar ao catálogo
      </button>
    </section>
  )
}

function thrustActive(keys: Record<string, boolean>) {
  return Boolean(keys.arrowup || keys.w)
}
