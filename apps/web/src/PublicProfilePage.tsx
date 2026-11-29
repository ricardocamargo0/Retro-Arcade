import { useEffect, useState } from 'react'
import { apiRequest, type PublicProfileResponse } from './lib/api'

type Props = {
  userId: string
  onBack: () => void
}

export function PublicProfilePage({ userId, onBack }: Props) {
  const [profile, setProfile] = useState<PublicProfileResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setProfile(null)
    apiRequest<PublicProfileResponse>(`/profiles/${encodeURIComponent(userId)}`)
      .then((result) => {
        if (active) setProfile(result)
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : 'Não foi possível carregar o perfil.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId])

  const achievements = profile
    ? [
        {
          icon: '🎮',
          title: 'Primeira partida',
          unlocked: profile.summary.totalMatches >= 1,
        },
        {
          icon: '🕹️',
          title: 'Arcade veterano',
          unlocked: profile.summary.totalMatches >= 5,
        },
        {
          icon: '💯',
          title: 'Centenário',
          unlocked: profile.summary.totalPoints >= 100,
        },
        {
          icon: '🏆',
          title: 'Pontuação máxima',
          unlocked: profile.summary.bestScore >= 7,
        },
      ]
    : []

  return (
    <section className="profile-page page-section">
      <button className="profile-back-button" onClick={onBack}>
        ← Voltar ao ranking
      </button>
      <div className="profile-heading">
        <div>
          <div className="section-kicker">COMMUNITY / PLAYER CARD</div>
          <h2>
            Perfil do <span>jogador.</span>
          </h2>
        </div>
        {profile && (
          <span className="profile-member-since">
            MEMBRO DESDE {new Date(profile.user.createdAt).toLocaleDateString('pt-BR')}
          </span>
        )}
      </div>

      {loading && <p className="profile-feedback">Carregando perfil...</p>}
      {error && <p className="profile-feedback profile-error">{error}</p>}
      {profile && (
        <>
          <div className="profile-identity">
            <div className="profile-avatar">
              {profile.user.displayName.slice(0, 1).toUpperCase()}
            </div>
            <div className="profile-identity-copy">
              <span className="profile-label">PLAYER</span>
              <h3>{profile.user.displayName}</h3>
              <p>Jogador da comunidade Retro Arcade</p>
            </div>
          </div>

          <div className="profile-stat-grid">
            <article className="profile-stat">
              <span>PARTIDAS ONLINE</span>
              <strong>{profile.summary.totalMatches}</strong>
              <small>partidas concluídas</small>
            </article>
            <article className="profile-stat">
              <span>PONTOS SOMADOS</span>
              <strong>{profile.summary.totalPoints}</strong>
              <small>em todas as partidas</small>
            </article>
            <article className="profile-stat">
              <span>MELHOR PONTUAÇÃO</span>
              <strong>{profile.summary.bestScore}</strong>
              <small>maior placar individual</small>
            </article>
          </div>

          <div className="profile-section-heading">
            <div>
              <div className="section-kicker">PROGRESSO</div>
              <h3>Conquistas.</h3>
            </div>
            <span>
              {achievements.filter((item) => item.unlocked).length}/{achievements.length}{' '}
              desbloqueadas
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
                  <p>
                    {achievement.unlocked ? 'Conquista desbloqueada.' : 'Ainda não desbloqueada.'}
                  </p>
                </div>
                <span className="achievement-status">
                  {achievement.unlocked ? 'DESBLOQUEADA' : 'BLOQUEADA'}
                </span>
              </article>
            ))}
          </div>
          <p className="profile-public-note">
            Este perfil mostra apenas informações públicas de jogo. E-mail e histórico detalhado
            permanecem privados.
          </p>
        </>
      )}
    </section>
  )
}
