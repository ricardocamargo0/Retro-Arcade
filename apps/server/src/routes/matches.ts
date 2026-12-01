/**
 * RESPONSABILIDADE: Rotas de partidas. Consultam histórico e recebem resultados para validação e persistência.
 */

import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/require-auth.js'
import { requireDatabase } from '../middleware/require-database.js'

const router = Router()

async function getPongRating(userId: string): Promise<number> {
  const results = await prisma.matchPlayer.findMany({
    where: { userId, match: { status: 'finished', game: { slug: 'pong' } } },
    orderBy: [{ match: { startedAt: 'asc' } }, { matchId: 'asc' }],
    select: { score: true },
  })
  return results.reduce((rating, result) => Math.max(0, rating + result.score), 0)
}

router.get('/profiles/:userId', requireDatabase, async (request, response) => {
  const userId = request.params.userId
  if (typeof userId !== 'string') {
    response.status(400).json({ error: 'Identificador inválido.', code: 'INVALID_PROFILE_ID' })
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, displayName: true, createdAt: true },
  })
  if (!user) {
    response.status(404).json({ error: 'Jogador não encontrado.', code: 'PROFILE_NOT_FOUND' })
    return
  }

  const [aggregate, pongRating] = await Promise.all([
    prisma.matchPlayer.aggregate({
      where: { userId: user.id, match: { status: 'finished' } },
      _count: { _all: true },
      _sum: { score: true },
      _max: { score: true },
    }),
    getPongRating(user.id),
  ])

  response.json({
    user,
    summary: {
      totalMatches: aggregate._count._all,
      totalPoints: pongRating,
      bestScore: Math.max(0, aggregate._max.score ?? 0),
    },
  })
})

router.get('/leaderboards/pong', requireDatabase, async (_request, response) => {
  const game = await prisma.game.findUnique({
    where: { slug: 'pong' },
    select: { id: true },
  })
  if (!game) {
    response.json({ game: 'pong', entries: [] })
    return
  }

  const matchPlayers = await prisma.matchPlayer.findMany({
    where: { userId: { not: null }, match: { gameId: game.id, status: 'finished' } },
    orderBy: [{ match: { startedAt: 'asc' } }, { matchId: 'asc' }],
    select: { userId: true, score: true },
  })
  const ratingByUser = new Map<string, { points: number; matches: number }>()
  for (const player of matchPlayers) {
    if (!player.userId) continue
    const current = ratingByUser.get(player.userId) ?? { points: 0, matches: 0 }
    current.points = Math.max(0, current.points + player.score)
    current.matches += 1
    ratingByUser.set(player.userId, current)
  }
  const rankedTotals = [...ratingByUser.entries()]
    .map(([userId, rating]) => ({ userId, ...rating }))
    .sort((a, b) => b.points - a.points || b.matches - a.matches)
    .slice(0, 10)
  const users = await prisma.user.findMany({
    where: { id: { in: rankedTotals.map((entry) => entry.userId) } },
    select: { id: true, displayName: true },
  })
  const userById = new Map(users.map((user) => [user.id, user]))

  response.json({
    game: 'pong',
    entries: rankedTotals.flatMap((entry, index) => {
      const user = userById.get(entry.userId)
      return user
        ? [
            {
              rank: index + 1,
              points: entry.points,
              matches: entry.matches,
              user,
            },
          ]
        : []
    }),
  })
})

router.get('/matches/me', requireDatabase, requireAuth, async (request, response) => {
  const userId = request.userId!
  const [entries, aggregate, pongRating] = await Promise.all([
    prisma.matchPlayer.findMany({
      where: { userId },
      orderBy: { match: { startedAt: 'desc' } },
      take: 20,
      include: {
        match: {
          include: {
            game: { select: { slug: true, title: true } },
            players: {
              include: { user: { select: { id: true, displayName: true } } },
            },
          },
        },
      },
    }),
    prisma.matchPlayer.aggregate({
      where: { userId },
      _count: { _all: true },
      _sum: { score: true },
      _max: { score: true },
    }),
    getPongRating(userId),
  ])

  response.json({
    entries: entries.map(({ score, match }) => ({
      id: match.id,
      game: match.game.slug,
      title: match.game.title,
      score,
      startedAt: match.startedAt,
      endedAt: match.endedAt,
      players: match.players.map((player) => ({
        user: player.user ?? { id: null, displayName: player.guestName ?? 'Visitante' },
        score: player.score,
        isWinner: player.isWinner,
      })),
    })),
    summary: {
      totalMatches: aggregate._count._all,
      totalPoints: pongRating,
      bestScore: Math.max(0, aggregate._max.score ?? 0),
    },
  })
})

export default router
