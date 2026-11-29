import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/require-auth.js'
import { requireDatabase } from '../middleware/require-database.js'

const router = Router()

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

  const aggregate = await prisma.matchPlayer.aggregate({
    where: { userId: user.id, match: { status: 'finished' } },
    _count: { _all: true },
    _sum: { score: true },
    _max: { score: true },
  })

  response.json({
    user,
    summary: {
      totalMatches: aggregate._count._all,
      totalPoints: aggregate._sum.score ?? 0,
      bestScore: aggregate._max.score ?? 0,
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

  const totals = await prisma.matchPlayer.groupBy({
    by: ['userId'],
    where: { userId: { not: null }, match: { gameId: game.id, status: 'finished' } },
    _sum: { score: true },
    _count: { _all: true },
    orderBy: [{ _sum: { score: 'desc' } }, { _count: { userId: 'desc' } }],
    take: 10,
  })
  const users = await prisma.user.findMany({
    where: {
      id: { in: totals.map((entry) => entry.userId).filter((id): id is string => id !== null) },
    },
    select: { id: true, displayName: true },
  })
  const userById = new Map(users.map((user) => [user.id, user]))

  response.json({
    game: 'pong',
    entries: totals.flatMap((entry, index) => {
      if (entry.userId === null) return []
      const user = userById.get(entry.userId)
      return user
        ? [
            {
              rank: index + 1,
              points: entry._sum.score ?? 0,
              matches: entry._count._all,
              user,
            },
          ]
        : []
    }),
  })
})

router.get('/matches/me', requireDatabase, requireAuth, async (request, response) => {
  const userId = request.userId!
  const [entries, aggregate] = await Promise.all([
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
      totalPoints: aggregate._sum.score ?? 0,
      bestScore: aggregate._max.score ?? 0,
    },
  })
})

export default router
