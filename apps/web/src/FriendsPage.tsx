/**
 * RESPONSABILIDADE: Tela social. Busca jogadores e apresenta solicitações e amizades do usuário autenticado.
 */

import { useEffect, useState } from 'react'
import { apiRequest, type AuthUser } from './lib/api'

type Player = { id: string; displayName: string }
type FriendshipData = {
  friends: { id: string; user: Player; since: string }[]
  incoming: { id: string; user: Player; createdAt: string }[]
  outgoing: { id: string; user: Player; createdAt: string }[]
}
type SearchPlayer = Player & { relationship: 'NONE' | 'PENDING' | 'ACCEPTED' }

export function FriendsPage({ user, onLogin }: { user: AuthUser | null; onLogin: () => void }) {
  const [data, setData] = useState<FriendshipData>({ friends: [], incoming: [], outgoing: [] })
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchPlayer[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    const next = await apiRequest<FriendshipData>('/friends')
    setData(next)
  }

  useEffect(() => {
    if (user)
      refresh().catch((cause) =>
        setError(cause instanceof Error ? cause.message : 'Falha ao carregar amigos.'),
      )
  }, [user])

  const search = async () => {
    if (query.trim().length < 2) {
      setError('Digite pelo menos 2 caracteres para buscar.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await apiRequest<{ users: SearchPlayer[] }>(
        '/friends/search?q=' + encodeURIComponent(query.trim()),
      )
      setResults(response.users)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível buscar jogadores.')
    } finally {
      setBusy(false)
    }
  }

  const sendRequest = async (userId: string) => {
    setBusy(true)
    setError('')
    try {
      await apiRequest('/friends/requests', { method: 'POST', body: JSON.stringify({ userId }) })
      await refresh()
      await search()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível enviar a solicitação.')
    } finally {
      setBusy(false)
    }
  }

  const accept = async (requestId: string) => {
    await apiRequest('/friends/requests/' + requestId + '/accept', { method: 'POST' })
    await refresh()
    await search()
  }

  const remove = async (requestId: string) => {
    await apiRequest('/friends/requests/' + requestId, { method: 'DELETE' })
    await refresh()
    await search()
  }

  if (!user) {
    return (
      <section className="friends-page page-section">
        <div className="section-kicker">JOGUE COM QUEM VOCÊ CONHECE</div>
        <h2>
          Seus <span>amigos.</span>
        </h2>
        <p>Entre na sua conta para adicionar jogadores e enviar convites para partidas.</p>
        <button className="button-primary" onClick={onLogin}>
          Entrar / Criar conta
        </button>
      </section>
    )
  }

  return (
    <section className="friends-page page-section">
      <div className="section-heading">
        <div>
          <div className="section-kicker">SUA GALERA DO ARCADE</div>
          <h2>
            Lista de <span>amigos.</span>
          </h2>
        </div>
        <span className="friends-count">{data.friends.length} amigos</span>
      </div>
      <div className="friends-search">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void search()
          }}
          placeholder="Buscar pelo nome do jogador..."
          aria-label="Buscar jogadores"
        />
        <button className="button-primary" onClick={() => void search()} disabled={busy}>
          Buscar
        </button>
      </div>
      {error && (
        <p className="room-error" role="alert">
          {error}
        </p>
      )}
      {results.length > 0 && (
        <div className="friends-panel">
          <h3>RESULTADOS DA BUSCA</h3>
          {results.map((player) => (
            <div className="friend-row" key={player.id}>
              <span className="friend-avatar">{player.displayName.slice(0, 1).toUpperCase()}</span>
              <strong>{player.displayName}</strong>
              {player.relationship === 'ACCEPTED' ? (
                <small>Já são amigos</small>
              ) : player.relationship === 'PENDING' ? (
                <small>Solicitação pendente</small>
              ) : (
                <button onClick={() => void sendRequest(player.id)} disabled={busy}>
                  ＋ Adicionar
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {data.incoming.length > 0 && (
        <div className="friends-panel">
          <h3>
            SOLICITAÇÕES RECEBIDAS <span>{data.incoming.length}</span>
          </h3>
          {data.incoming.map((item) => (
            <div className="friend-row" key={item.id}>
              <span className="friend-avatar">
                {item.user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <strong>{item.user.displayName}</strong>
              <button className="button-primary" onClick={() => void accept(item.id)}>
                Aceitar
              </button>
              <button className="friend-muted-button" onClick={() => void remove(item.id)}>
                Recusar
              </button>
            </div>
          ))}
        </div>
      )}
      {data.outgoing.length > 0 && (
        <div className="friends-panel">
          <h3>SOLICITAÇÕES ENVIADAS</h3>
          {data.outgoing.map((item) => (
            <div className="friend-row" key={item.id}>
              <span className="friend-avatar">
                {item.user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <strong>{item.user.displayName}</strong>
              <small>Aguardando resposta</small>
              <button className="friend-muted-button" onClick={() => void remove(item.id)}>
                Cancelar
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="friends-panel">
        <h3>SEUS AMIGOS</h3>
        {data.friends.length ? (
          data.friends.map((item) => (
            <div className="friend-row" key={item.id}>
              <span className="friend-avatar">
                {item.user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <strong>{item.user.displayName}</strong>
              <small>Amigo desde {new Date(item.since).toLocaleDateString('pt-BR')}</small>
              <button className="friend-muted-button" onClick={() => void remove(item.id)}>
                Remover
              </button>
            </div>
          ))
        ) : (
          <p>Você ainda não adicionou amigos. Busque jogadores pelo nome acima!</p>
        )}
      </div>
    </section>
  )
}
