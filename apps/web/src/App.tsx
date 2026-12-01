/**
 * RESPONSABILIDADE: Componente raiz da aplicação. Coordena navegação, autenticação, rankings, catálogo e abertura dos jogos.
 */

import { useEffect, useMemo, useState } from 'react'
import { GAME_CATALOG } from '@retro-arcade/shared'
import { AuthPanel } from './AuthPanel'
import { ProfilePage } from './ProfilePage'
import { PublicProfilePage } from './PublicProfilePage'
import { FriendsPage } from './FriendsPage'
import {
  apiRequest,
  type AuthUser,
  type LeaderboardEntry,
  type PongLeaderboardEntry,
} from './lib/api'
import { SnakeGame } from './games/SnakeGame'
import { TetrisGame } from './games/TetrisGame'
import { ShooterGame } from './games/ShooterGames'
import { BomberArenaGame } from './games/BomberArenaGame'
import { CatalogGame } from './games/CatalogGames'
import { PongGame } from './games/PongGame'
import { RoomLobby } from './multiplayer/RoomLobby'
import './App.css'

type Filter = 'all' | 'solo' | 'multi' | 'available'
type GameVisual = { icon: string; genre: string; color: string; players: string }

const visuals: Record<string, GameVisual> = {
  snake: { icon: '🐍', genre: 'ARCADE', color: 'lime', players: '1 jogador' },
  'maze-chaser': { icon: '👾', genre: 'LABIRINTO', color: 'violet', players: '1 jogador' },
  tetris: { icon: '🧩', genre: 'PUZZLE', color: 'blue', players: '1–2 jogadores' },
  pong: { icon: '🏓', genre: 'ESPORTES', color: 'cyan', players: '2 jogadores' },
  'space-invaders': { icon: '🚀', genre: 'SHOOTER', color: 'pink', players: '1 jogador' },
  breakout: { icon: '🧱', genre: 'ARCADE', color: 'orange', players: '1 jogador' },
  'bomber-arena': { icon: '💣', genre: 'PARTY', color: 'red', players: '2–4 jogadores' },
  asteroids: { icon: '☄️', genre: 'ESPAÇO', color: 'indigo', players: '1 jogador' },
}

const filters: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todos os jogos' },
  { id: 'solo', label: 'Um jogador' },
  { id: 'multi', label: 'Multiplayer' },
  { id: 'available', label: 'Em breve' },
]

// O componente raiz coordena a navegação. Os jogos e páginas ficam em componentes separados.
// Componente raiz: centraliza navegação e escolhe qual página ou jogo será exibido.
function App() {
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [activeNav, setActiveNav] = useState('Início')
  const [activeGame, setActiveGame] = useState<
    | 'snake'
    | 'pong'
    | 'maze-chaser'
    | 'breakout'
    | 'tetris'
    | 'space-invaders'
    | 'asteroids'
    | 'bomber-arena'
    | null
  >(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [pongLeaderboard, setPongLeaderboard] = useState<PongLeaderboardEntry[]>([])
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null)

  useEffect(() => {
    apiRequest<{ user: AuthUser }>('/auth/me')
      .then((result) => setUser(result.user))
      .catch(() => undefined)
    apiRequest<{ entries: LeaderboardEntry[] }>('/leaderboards/snake')
      .then((result) => setLeaderboard(result.entries))
      .catch(() => setLeaderboard([]))
    apiRequest<{ entries: PongLeaderboardEntry[] }>('/leaderboards/pong')
      .then((result) => setPongLeaderboard(result.entries))
      .catch(() => setPongLeaderboard([]))
  }, [])

  useEffect(() => {
    if (activeNav !== 'Ranking') return
    apiRequest<{ entries: PongLeaderboardEntry[] }>('/leaderboards/pong')
      .then((result) => setPongLeaderboard(result.entries))
      .catch(() => setPongLeaderboard([]))
  }, [activeNav])

  // O recorde local continua disponível para visitantes; persistência no ranking exige login.
  // Visitantes mantêm o recorde local; salvar no ranking exige uma conta autenticada.
  const saveSnakeScore = async (score: number) => {
    if (!user) {
      showNotice(
        'Entre ou crie uma conta para salvar seu recorde no ranking. Seu recorde local continua guardado.',
      )
      return
    }
    try {
      const result = await apiRequest<{ saved: boolean; personalBest: number }>('/scores', {
        method: 'POST',
        body: JSON.stringify({ game: 'snake', value: score }),
      })
      showNotice(
        result.saved
          ? 'Novo recorde salvo no seu perfil!'
          : 'Partida registrada. Seu recorde pessoal continua sendo ' + result.personalBest + '.',
      )
      const ranking = await apiRequest<{ entries: LeaderboardEntry[] }>('/leaderboards/snake')
      setLeaderboard(ranking.entries)
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Não foi possível salvar a pontuação.')
    }
  }

  // O catálogo é filtrado por modo e texto de busca sem alterar a lista original compartilhada.
  // Filtra o catálogo compartilhado sem modificar a lista original de jogos.
  const games = useMemo(
    () =>
      GAME_CATALOG.filter((game) => {
        const matchesFilter =
          filter === 'all' ||
          (filter === 'solo' && game.modes.includes('single-player')) ||
          (filter === 'multi' && game.modes.includes('multiplayer')) ||
          (filter === 'available' && game.status !== 'available')
        return (
          matchesFilter &&
          `${game.title} ${game.description}`.toLowerCase().includes(search.toLowerCase())
        )
      }),
    [filter, search],
  )

  const openPublicProfile = (userId: string) => {
    setSelectedProfileId(userId)
    setActiveNav('Perfil público')
  }

  const showNotice = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3200)
  }

  if (activeGame) {
    return (
      <main className="game-stage">
        <div className="game-stage-brand">
          <span className="brand-mark">
            R<span>A</span>
          </span>
          <span className="brand-name">
            RETRO<span>ARCADE</span>
          </span>
        </div>
        {activeGame === 'snake' ? (
          <SnakeGame onExit={() => setActiveGame(null)} onGameOver={saveSnakeScore} />
        ) : activeGame === 'pong' ? (
          <PongGame onExit={() => setActiveGame(null)} />
        ) : activeGame === 'tetris' ? (
          <TetrisGame onExit={() => setActiveGame(null)} />
        ) : activeGame === 'space-invaders' || activeGame === 'asteroids' ? (
          <ShooterGame kind={activeGame} onExit={() => setActiveGame(null)} />
        ) : activeGame === 'bomber-arena' ? (
          <BomberArenaGame onExit={() => setActiveGame(null)} />
        ) : (
          <CatalogGame game={activeGame} onExit={() => setActiveGame(null)} />
        )}
      </main>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#inicio"
          aria-label="Retro Arcade início"
          onClick={(event) => {
            event.preventDefault()
            setActiveNav('Início')
          }}
        >
          <span className="brand-mark">
            R<span>A</span>
          </span>
          <span className="brand-name">
            RETRO<span>ARCADE</span>
          </span>
        </a>
        <div className="sidebar-label">MENU PRINCIPAL</div>
        <nav className="side-nav" aria-label="Navegação principal">
          {[
            ['⌂', 'Início', '#inicio'],
            ['▦', 'Explorar jogos', '#jogos'],
            ['◉', 'Multiplayer', '#multiplayer'],
            ['♜', 'Ranking', '#ranking'],
            ['♙', 'Meu perfil', '#perfil'],
            ['♡', 'Amigos', '#amigos'],
          ].map(([icon, label, href]) => (
            <a
              key={label}
              href={href}
              className={activeNav === label ? 'nav-link active' : 'nav-link'}
              onClick={(event) => {
                event.preventDefault()
                setActiveNav(label)
              }}
            >
              <span className="nav-icon">{icon}</span>
              {label}
              {label === 'Multiplayer' && <span className="nav-live" />}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <span className="promo-orbit">✦</span>
            <strong>O jogo nunca acaba.</strong>
            <p>Clássicos, novos desafios e diversão com a galera.</p>
            <a
              href="#jogos"
              onClick={(event) => {
                event.preventDefault()
                setActiveNav('Explorar jogos')
              }}
            >
              Descobrir jogos <span>↗</span>
            </a>
          </div>
          <div className="sidebar-foot">
            <span className="online-dot" /> SISTEMA ONLINE <span>v0.1</span>
          </div>
        </div>
      </aside>

      <main className="main-content" id="inicio">
        <header className="topbar">
          <div className="breadcrumb">
            <span>ARCADE</span>
            <i>/</i> {activeNav.toUpperCase()}
          </div>
          <div className="top-actions">
            <span className="top-status">
              <span className="online-dot" /> {user ? 'Conta conectada' : 'Jogue como visitante'}
            </span>
            <button className="profile-button" onClick={() => setAuthOpen(true)}>
              <span className="avatar">
                {user ? user.displayName.slice(0, 1).toUpperCase() : 'V'}
              </span>
              <span>{user ? user.displayName : 'Entrar / Criar conta'}</span>
              <span className="chevron">⌄</span>
            </button>
          </div>
        </header>
        <nav className="mobile-nav" aria-label="Navegação móvel">
          <a
            href="#inicio"
            className={activeNav === 'Início' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              setActiveNav('Início')
            }}
          >
            ⌂ <span>Início</span>
          </a>
          <a
            href="#jogos"
            className={activeNav === 'Explorar jogos' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              setActiveNav('Explorar jogos')
            }}
          >
            ▦ <span>Jogos</span>
          </a>
          <a
            href="#multiplayer"
            className={activeNav === 'Multiplayer' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              setActiveNav('Multiplayer')
            }}
          >
            ◉ <span>Multiplayer</span>
          </a>
          <a
            href="#ranking"
            className={activeNav === 'Ranking' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              setActiveNav('Ranking')
            }}
          >
            ♜ <span>Ranking</span>
          </a>
          <a
            href="#amigos"
            className={activeNav === 'Amigos' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              setActiveNav('Amigos')
            }}
          >
            ♡ <span>Amigos</span>
          </a>
          <a
            href="#perfil"
            className={activeNav === 'Meu perfil' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              setActiveNav('Meu perfil')
            }}
          >
            ♙ <span>Perfil</span>
          </a>
        </nav>

        {activeNav === 'Início' && (
          <section className="hero">
            <div className="hero-grid" aria-hidden="true" />
            <div className="hero-copy">
              <div className="hero-kicker">
                <span className="kicker-line" /> SEU FLIPERAMA, SEM SAIR DE CASA
              </div>
              <h1>
                O passado
                <br />
                nunca foi tão <em>play.</em>
              </h1>
              <p>
                Entre no clima dos clássicos. Jogue sozinho, desafie seus amigos e faça história no
                seu próprio arcade.
              </p>
              <div className="hero-actions">
                <button className="button-primary" onClick={() => setActiveNav('Explorar jogos')}>
                  <span>▶</span> Explorar jogos
                </button>
                <button
                  className="button-secondary hero-friends-button"
                  onClick={() => setActiveNav('Multiplayer')}
                >
                  Jogar com amigos <span>↗</span>
                </button>
              </div>
              <div className="hero-stats">
                <div>
                  <strong>08</strong>
                  <span>JOGOS NO CATÁLOGO</span>
                </div>
                <i />
                <div>
                  <strong>∞</strong>
                  <span>DIVERSÃO</span>
                </div>
                <i />
                <div>
                  <strong>2–4</strong>
                  <span>JOGADORES EM GRUPO</span>
                </div>
              </div>
            </div>
            <div className="hero-art" aria-label="Ilustração neon de fliperama retrô">
              <div className="art-ring ring-one" />
              <div className="art-ring ring-two" />
              <div className="pixel-star star-one">✦</div>
              <div className="pixel-star star-two">✧</div>
              <div className="arcade-machine">
                <div className="machine-top">
                  <span>RETRO ARCADE</span>
                  <b>● ● ●</b>
                </div>
                <div className="machine-screen">
                  <div className="screen-scan" />
                  <span className="screen-ghost">
                    INSERT
                    <br />
                    COIN
                  </span>
                  <span className="screen-pac">◕</span>
                </div>
                <div className="machine-controls">
                  <span className="joystick" />
                  <span className="control-dot pink" />
                  <span className="control-dot cyan" />
                  <span className="control-dot lime" />
                </div>
                <div className="machine-slot" />
              </div>
              <div className="floating-chip chip-left">
                8-BIT
                <br />
                <b>POWER</b>
              </div>
              <div className="floating-chip chip-right">
                <span>★</span> PLAYER 01
              </div>
              <div className="art-caption">
                PRESS START TO PLAY <span>_</span>
              </div>
            </div>
            <div className="hero-bottom-line">
              <span>EST. 1985</span>
              <span>PIXELS • NOSTALGIA • COMPETIÇÃO</span>
              <span>SCROLL TO EXPLORE ↓</span>
            </div>
          </section>
        )}

        {activeNav === 'Explorar jogos' && (
          <section className="games-section section-block page-section" id="jogos">
            <div className="section-heading">
              <div>
                <div className="section-kicker">ESCOLHA SUA PRÓXIMA AVENTURA</div>
                <h2>
                  Explore o <span>catálogo.</span>
                </h2>
              </div>
              <a
                className="text-link"
                href="#jogos"
                onClick={() => {
                  setFilter('all')
                  setSearch('')
                }}
              >
                Ver todos os jogos <span>↗</span>
              </a>
            </div>
            <div className="catalog-toolbar">
              <div className="filter-tabs" role="group" aria-label="Filtrar jogos">
                {filters.map((item) => (
                  <button
                    key={item.id}
                    className={filter === item.id ? 'filter-tab selected' : 'filter-tab'}
                    onClick={() => setFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <label className="search-box">
                <span>⌕</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar jogo..."
                  aria-label="Buscar jogo"
                />
                <kbd>⌘ K</kbd>
              </label>
            </div>
            <div className="game-grid">
              {games.map((game, index) => {
                const visual = visuals[game.id] ?? visuals.snake
                return (
                  <article
                    className={`game-card ${visual.color} ${game.status === 'available' ? 'playable' : ''}`}
                    key={game.id}
                    style={{ animationDelay: `${index * 55}ms` }}
                    onClick={() => {
                      if (
                        [
                          'snake',
                          'pong',
                          'maze-chaser',
                          'breakout',
                          'tetris',
                          'space-invaders',
                          'asteroids',
                          'bomber-arena',
                        ].includes(game.id)
                      )
                        setActiveGame(
                          game.id as
                            | 'snake'
                            | 'pong'
                            | 'maze-chaser'
                            | 'breakout'
                            | 'tetris'
                            | 'space-invaders'
                            | 'asteroids'
                            | 'bomber-arena',
                        )
                    }}
                    onKeyDown={(event) => {
                      if (
                        (event.key === 'Enter' || event.key === ' ') &&
                        [
                          'snake',
                          'pong',
                          'maze-chaser',
                          'breakout',
                          'tetris',
                          'space-invaders',
                          'asteroids',
                          'bomber-arena',
                        ].includes(game.id)
                      )
                        setActiveGame(
                          game.id as
                            | 'snake'
                            | 'pong'
                            | 'maze-chaser'
                            | 'breakout'
                            | 'tetris'
                            | 'space-invaders'
                            | 'asteroids'
                            | 'bomber-arena',
                        )
                    }}
                    role={
                      [
                        'snake',
                        'pong',
                        'maze-chaser',
                        'breakout',
                        'tetris',
                        'space-invaders',
                        'asteroids',
                        'bomber-arena',
                      ].includes(game.id)
                        ? 'button'
                        : undefined
                    }
                    tabIndex={
                      [
                        'snake',
                        'pong',
                        'maze-chaser',
                        'breakout',
                        'tetris',
                        'space-invaders',
                        'asteroids',
                        'bomber-arena',
                      ].includes(game.id)
                        ? 0
                        : undefined
                    }
                    aria-label={
                      [
                        'snake',
                        'pong',
                        'maze-chaser',
                        'breakout',
                        'tetris',
                        'space-invaders',
                        'asteroids',
                        'bomber-arena',
                      ].includes(game.id)
                        ? `Jogar ${game.title}`
                        : undefined
                    }
                  >
                    <div className="game-art">
                      <span className="game-genre">{visual.genre}</span>
                      <span className="game-number">0{index + 1}</span>
                      <div className="game-art-grid" />
                      <span className="game-emoji">{visual.icon}</span>
                      <span className="art-spark spark-a">✦</span>
                      <span className="art-spark spark-b">✧</span>
                      <span className="game-status">
                        {game.status === 'in-development'
                          ? 'EM DESENVOLVIMENTO'
                          : game.status === 'available'
                            ? 'DISPONÍVEL'
                            : 'EM BREVE'}
                      </span>
                    </div>
                    <div className="game-info">
                      <div>
                        <h3>{game.title}</h3>
                        <p>{game.description}</p>
                      </div>
                      <span className="game-arrow">↗</span>
                    </div>
                    <div className="game-meta">
                      <span>♙ {visual.players}</span>
                      <span>
                        {game.modes.includes('multiplayer') ? '◉ SOLO + MULTI' : '◉ SOLO'}
                      </span>
                    </div>
                  </article>
                )
              })}
              {games.length === 0 && (
                <div className="empty-state">
                  Nenhum jogo encontrado. Tente outro nome ou filtro.
                </div>
              )}
            </div>
          </section>
        )}

        <section
          className="multiplayer-section section-block page-section"
          id="multiplayer"
          style={{ display: activeNav === 'Multiplayer' ? undefined : 'none' }}
        >
          <div className="multiplayer-copy">
            <div className="section-kicker">A DIVERSÃO É MELHOR EM GRUPO</div>
            <h2>
              Chame a galera.
              <br />
              <span>Comece a partida.</span>
            </h2>
            <p>
              Prepare o controle, reúna os amigos e transforme qualquer pausa em uma disputa
              lendária.
            </p>
            <RoomLobby playerName={user?.displayName ?? 'Visitante'} userId={user?.id} />
          </div>
          <div className="multiplayer-visual">
            <div className="multi-glow" />
            <div className="player player-one">
              <span>1P</span>
              <b>PLAYER ONE</b>
            </div>
            <div className="versus">VS</div>
            <div className="player player-two">
              <span>2P</span>
              <b>PLAYER TWO</b>
            </div>
            <div className="multi-foot">
              <span>●</span> CONVITES ENTRE AMIGOS <strong>ATIVO</strong>
            </div>
          </div>
        </section>

        {activeNav === 'Meu perfil' && (
          <ProfilePage user={user} onLogin={() => setAuthOpen(true)} />
        )}

        {activeNav === 'Amigos' && <FriendsPage user={user} onLogin={() => setAuthOpen(true)} />}

        {activeNav === 'Perfil público' && selectedProfileId && (
          <PublicProfilePage userId={selectedProfileId} onBack={() => setActiveNav('Ranking')} />
        )}

        {activeNav === 'Ranking' && (
          <section className="ranking-page page-section" id="ranking">
            <div className="section-heading">
              <div>
                <div className="section-kicker">HALL DA FAMA / ARCADE</div>
                <h2>
                  Ranking da <span>comunidade.</span>
                </h2>
              </div>
              {!user && (
                <button className="button-primary" onClick={() => setAuthOpen(true)}>
                  Entrar para competir
                </button>
              )}
            </div>
            <div className="ranking-grid">
              <article className="ranking-board">
                <div className="ranking-board-heading">
                  <span className="ranking-board-icon">🐍</span>
                  <div>
                    <strong>Snake</strong>
                    <small>MAIOR RECORDE INDIVIDUAL</small>
                  </div>
                </div>
                {leaderboard.length > 0 ? (
                  <ol className="ranking-list">
                    {leaderboard.map((entry) => (
                      <li key={entry.user.id}>
                        <span>
                          <b>#{entry.rank}</b>
                          <button
                            className="ranking-player-link"
                            onClick={() => openPublicProfile(entry.user.id)}
                          >
                            {entry.user.displayName}
                          </button>
                        </span>
                        <strong>{entry.score.toLocaleString('pt-BR')}</strong>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="ranking-empty">Ainda não há recordes registrados.</p>
                )}
              </article>
              <article className="ranking-board">
                <div className="ranking-board-heading">
                  <span className="ranking-board-icon">🏓</span>
                  <div>
                    <strong>Pong Online</strong>
                    <small>PONTOS SOMADOS EM PARTIDAS</small>
                  </div>
                </div>
                {pongLeaderboard.length > 0 ? (
                  <ol className="ranking-list">
                    {pongLeaderboard.map((entry) => (
                      <li key={entry.user.id}>
                        <span>
                          <b>#{entry.rank}</b>
                          <button
                            className="ranking-player-link"
                            onClick={() => openPublicProfile(entry.user.id)}
                          >
                            {entry.user.displayName}
                          </button>
                          <small>{entry.matches} partidas</small>
                        </span>
                        <strong>{entry.points.toLocaleString('pt-BR')}</strong>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="ranking-empty">
                    As pontuações de Pong aparecerão após as partidas online.
                  </p>
                )}
              </article>
            </div>
            <p className="ranking-disclaimer">
              O ranking de Pong considera somente partidas concluídas e jogadores com conta
              autenticada.
            </p>
          </section>
        )}
        <footer className="footer">
          <a
            className="footer-brand"
            href="#inicio"
            onClick={(event) => {
              event.preventDefault()
              setActiveNav('Início')
            }}
          >
            RETRO<span>ARCADE</span>
          </a>
          <span>FEITO PARA QUEM NUNCA PAROU DE JOGAR.</span>
          <span>© 2026 RETRO ARCADE</span>
        </footer>
      </main>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {authOpen && (
        <AuthPanel
          user={user}
          onAuthenticated={setUser}
          onLogout={() => setUser(null)}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  )
}

export default App
