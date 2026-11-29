import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/require-auth.js'
import { requireDatabase } from '../middleware/require-database.js'

const router = Router()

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
        user: player.user,
        score: player.score,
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
