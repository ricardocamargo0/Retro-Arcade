import { useEffect, useState } from 'react'
import {
  apiRequest,
  type AuthUser,
  type MatchHistoryEntry,
  type MatchHistoryResponse,
} from './lib/api'

type Props = {
  user: AuthUser | null
  onLogin: () => void
}

const dateTime = (value: string) =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )

export function ProfilePage({ user, onLogin }: Props) {
  const [history, setHistory] = useState<MatchHistoryEntry[]>([])
  const [summary, setSummary] = useState<MatchHistoryResponse['summary'] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) {
      setHistory([])
      setSummary(null)
      return
    }

    let active = true
    setLoading(true)
    setError('')
    apiRequest<MatchHistoryResponse>('/matches/me')
      .then((result) => {
        if (!active) return
        setHistory(result.entries)
        setSummary(result.summary)
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error ? reason.message : 'Não foi possível carregar seu histórico.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user])

  if (!user) {
    return (
      <section className="profile-page page-section">
        <div className="section-kicker">PLAYER ACCOUNT / PERFIL</div>
        <div className="profile-guest">
          <span className="profile-guest-icon">♟</span>
          <h2>
            Seu arcade começa <span>com você.</span>
          </h2>
          <p>Entre na sua conta para acompanhar suas partidas, pontuações e conquistas.</p>
          <button className="button-primary" onClick={onLogin}>
            Entrar ou criar conta
          </button>
        </div>
      </section>
    )
  }

  const achievements = [
    {
      icon: '🎮',
      title: 'Primeira partida',
      detail: 'Registre sua primeira partida online.',
      unlocked: (summary?.totalMatches ?? 0) >= 1,
    },
    {
      icon: '🕹️',
      title: 'Arcade veterano',
      detail: 'Jogue 5 partidas online.',
      unlocked: (summary?.totalMatches ?? 0) >= 5,
    },
    {
      icon: '💯',
      title: 'Centenário',
      detail: 'Some 100 pontos em partidas.',
      unlocked: (summary?.totalPoints ?? 0) >= 100,
    },
    {
      icon: '🏆',
      title: 'Pontuação máxima',
      detail: 'Alcance 7 pontos em uma partida.',
      unlocked: (summary?.bestScore ?? 0) >= 7,
    },
  ]

  return (
    <section className="profile-page page-section">
      <div className="profile-heading">
        <div>
          <div className="section-kicker">PLAYER ACCOUNT / PERFIL</div>
          <h2>
            Área do <span>jogador.</span>
          </h2>
        </div>
        <span className="profile-member-since">
          MEMBRO DESDE {new Date(user.createdAt).toLocaleDateString('pt-BR')}
        </span>
      </div>

      <div className="profile-identity">
        <div className="profile-avatar">{user.displayName.slice(0, 1).toUpperCase()}</div>
        <div className="profile-identity-copy">
          <span className="profile-label">PLAYER</span>
          <h3>{user.displayName}</h3>
          <p>{user.email ?? 'Conta sem e-mail vinculado'}</p>
        </div>
        <span className="profile-online">
          <i /> CONTA ATIVA
        </span>
      </div>

      <div className="profile-stat-grid">
        <article className="profile-stat">
          <span>PARTIDAS ONLINE</span>
          <strong>{summary?.totalMatches ?? '—'}</strong>
          <small>partidas registradas</small>
        </article>
        <article className="profile-stat">
          <span>PONTOS SOMADOS</span>
          <strong>{summary?.totalPoints ?? '—'}</strong>
          <small>em todas as partidas</small>
        </article>
        <article className="profile-stat">
          <span>MELHOR PONTUAÇÃO</span>
          <strong>{summary?.bestScore ?? '—'}</strong>
          <small>maior placar individual</small>
        </article>
      </div>

      <div className="profile-section-heading">
        <div>
          <div className="section-kicker">PROGRESSO</div>
          <h3>Suas conquistas.</h3>
        </div>
        <span>
          {achievements.filter((item) => item.unlocked).length}/{achievements.length} desbloqueadas
        </span>
      </div>
      <div className="achievement-grid">
        {achievements.map((achievement) => (
          <article
            className={achievement.unlocked ? 'achievement-card unlocked' : 'achievement-card'}
            key={achievement.title}
          >
            <span className="achievement-icon">{achievement.icon}</span>
            <div>
              <strong>{achievement.title}</strong>
              <p>{achievement.detail}</p>
            </div>
            <span className="achievement-status">
              {achievement.unlocked ? 'DESBLOQUEADA' : 'BLOQUEADA'}
            </span>
          </article>
        ))}
      </div>

      <div className="profile-section-heading profile-history-heading">
        <div>
          <div className="section-kicker">SEU CAMINHO NO ARCADE</div>
          <h3>Partidas recentes.</h3>
        </div>
        <span>ÚLTIMAS 20</span>
      </div>
      {loading && <p className="profile-feedback">Carregando seu histórico...</p>}
      {error && <p className="profile-feedback profile-error">{error}</p>}
      {!loading && !error && history.length === 0 && (
        <div className="profile-empty">
          <span>🏓</span>
          <strong>Nenhuma partida registrada ainda.</strong>
          <p>Entre em uma sala multiplayer e sua primeira partida aparecerá aqui.</p>
        </div>
      )}
      {history.length > 0 && (
        <div className="match-history">
          {history.map((entry) => {
            const opponents = entry.players.filter((player) => player.user.id !== user.id)
            const opponent = opponents[0]
            const result = opponent
              ? entry.score > opponent.score
                ? 'VITÓRIA'
                : entry.score < opponent.score
                  ? 'DERROTA'
                  : 'EMPATE'
              : 'CONCLUÍDA'
            return (
              <article className="match-history-item" key={entry.id}>
                <div className="match-game-icon">🏓</div>
                <div className="match-history-main">
                  <strong>{entry.title}</strong>
                  <span>
                    {dateTime(entry.startedAt)} ·{' '}
                    {opponent
                      ? 'vs. ' + opponent.user.displayName
                      : 'adversário visitante ou sem conta'}
                  </span>
                </div>
                <div className="match-history-score">
                  <strong>{entry.score}</strong>
                  <span>PONTOS</span>
                </div>
                <span
                  className={
                    result === 'VITÓRIA'
                      ? 'match-result win'
                      : result === 'DERROTA'
                        ? 'match-result loss'
                        : 'match-result'
                  }
                >
                  {result}
                </span>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
