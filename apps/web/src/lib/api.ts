/**
 * RESPONSABILIDADE: Camada HTTP do frontend. Centraliza URL da API, envio de credenciais, erros e tipos de resposta.
 */

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(API_BASE + '/api' + path, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  if (response.status === 204) return undefined as T
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(
      payload.error ?? 'Não foi possível concluir a solicitação.',
      response.status,
      payload.code,
    )
  }
  return payload as T
}

export type AuthUser = {
  id: string
  displayName: string
  email: string | null
  createdAt: string
}

export type LeaderboardEntry = {
  rank: number
  score: number
  achievedAt: string
  user: { id: string; displayName: string }
}

export type MatchHistoryEntry = {
  id: string
  game: string
  title: string
  score: number
  startedAt: string
  endedAt: string | null
  players: { user: { id: string | null; displayName: string }; score: number; isWinner: boolean }[]
}

export type MatchHistoryResponse = {
  entries: MatchHistoryEntry[]
  summary: {
    totalMatches: number
    totalPoints: number
    bestScore: number
  }
}

export type PublicProfileResponse = {
  user: { id: string; displayName: string; createdAt: string }
  summary: MatchHistoryResponse['summary']
}

export type PongLeaderboardEntry = {
  rank: number
  points: number
  matches: number
  user: { id: string; displayName: string }
}
