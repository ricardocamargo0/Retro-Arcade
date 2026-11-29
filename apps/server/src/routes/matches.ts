import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/require-auth.js'
import { requireDatabase } from '../middleware/require-database.js'

const router = Router()

router.get('/matches/me', requireDatabase, requireAuth, async (request, response) => {
  const entries = await prisma.matchPlayer.findMany({
    where: { userId: request.userId! },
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
  })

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
  })
})

export default router
