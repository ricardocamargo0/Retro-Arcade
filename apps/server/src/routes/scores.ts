/**
 * RESPONSABILIDADE: Rotas de pontuação. Validam e registram recordes e disponibilizam rankings.
 */

import { Router } from 'express'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/require-auth.js'
import { requireDatabase } from '../middleware/require-database.js'

const router = Router()
const scoreLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})
const scoreSchema = z.object({
  game: z.enum(['snake']),
  value: z.number().int().min(0).max(1_000_000),
})

router.get('/leaderboards/:game', requireDatabase, async (request, response) => {
  const slug = request.params.game
  if (typeof slug !== 'string') {
    response.status(404).json({ error: 'Jogo não encontrado.', code: 'GAME_NOT_FOUND' })
    return
  }
  const game = await prisma.game.findUnique({ where: { slug } })
  if (!game || !game.enabled) {
    response.status(404).json({ error: 'Jogo não encontrado.', code: 'GAME_NOT_FOUND' })
    return
  }
  const scores = await prisma.score.findMany({
    where: { gameId: game.id },
    orderBy: [{ value: 'desc' }, { createdAt: 'asc' }],
    distinct: ['userId'],
    take: 10,
    select: { value: true, createdAt: true, user: { select: { id: true, displayName: true } } },
  })
  response.json({
    game: game.slug,
    entries: scores.map((entry, index) => ({
      rank: index + 1,
      score: entry.value,
      achievedAt: entry.createdAt,
      user: entry.user,
    })),
  })
})

router.get('/me', requireDatabase, requireAuth, async (request, response) => {
  const scores = await prisma.score.findMany({
    where: { userId: request.userId! },
    orderBy: [{ value: 'desc' }, { createdAt: 'asc' }],
    distinct: ['gameId'],
    include: { game: { select: { slug: true, title: true } } },
  })
  response.json({
    entries: scores.map((entry) => ({
      game: entry.game.slug,
      title: entry.game.title,
      score: entry.value,
      achievedAt: entry.createdAt,
    })),
  })
})

router.post('/scores', scoreLimiter, requireDatabase, requireAuth, async (request, response) => {
  const parsed = scoreSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Pontuação ou jogo inválido.', code: 'INVALID_INPUT' })
    return
  }
  const { game: slug, value } = parsed.data
  const game = await prisma.game.findUnique({
    where: { slug },
    select: { id: true, enabled: true },
  })
  if (!game?.enabled) {
    response.status(404).json({ error: 'Jogo não encontrado.', code: 'GAME_NOT_FOUND' })
    return
  }
  const previous = await prisma.score.findFirst({
    where: { userId: request.userId!, gameId: game.id },
    orderBy: { value: 'desc' },
    select: { value: true },
  })
  if (previous && previous.value >= value) {
    response.json({ saved: false, personalBest: previous.value })
    return
  }
  await prisma.score.create({ data: { userId: request.userId!, gameId: game.id, value } })
  response.status(201).json({ saved: true, personalBest: value })
})

export default router
