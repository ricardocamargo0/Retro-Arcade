/**
 * RESPONSABILIDADE: Rotas sociais. Buscam usuários e criam/atualizam solicitações de amizade.
 */

import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/require-auth.js'
import { requireDatabase } from '../middleware/require-database.js'

const router = Router()
const searchSchema = z.object({ q: z.string().trim().min(2).max(30) })
const userSelect = { id: true, displayName: true } as const

router.use(requireDatabase, requireAuth)

router.get('/friends', async (request, response) => {
  const userId = request.userId!
  const [relations, incoming, outgoing] = await Promise.all([
    prisma.friendship.findMany({
      where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { addresseeId: userId }] },
      include: { requester: { select: userSelect }, addressee: { select: userSelect } },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.friendship.findMany({
      where: { status: 'PENDING', addresseeId: userId },
      include: { requester: { select: userSelect } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.friendship.findMany({
      where: { status: 'PENDING', requesterId: userId },
      include: { addressee: { select: userSelect } },
      orderBy: { createdAt: 'desc' },
    }),
  ])
  response.json({
    friends: relations.map((relation) => ({
      id: relation.id,
      user: relation.requesterId === userId ? relation.addressee : relation.requester,
      since: relation.updatedAt,
    })),
    incoming: incoming.map((relation) => ({
      id: relation.id,
      user: relation.requester,
      createdAt: relation.createdAt,
    })),
    outgoing: outgoing.map((relation) => ({
      id: relation.id,
      user: relation.addressee,
      createdAt: relation.createdAt,
    })),
  })
})

router.get('/friends/search', async (request, response) => {
  const parsed = searchSchema.safeParse(request.query)
  if (!parsed.success) {
    response.status(400).json({ error: 'Digite pelo menos 2 caracteres.', code: 'INVALID_SEARCH' })
    return
  }
  const userId = request.userId!
  const users = await prisma.user.findMany({
    where: {
      id: { not: userId },
      displayName: { contains: parsed.data.q, mode: 'insensitive' },
    },
    select: userSelect,
    take: 10,
    orderBy: { displayName: 'asc' },
  })
  const relations = await prisma.friendship.findMany({
    where: {
      OR: [
        { requesterId: userId, addresseeId: { in: users.map((user) => user.id) } },
        { addresseeId: userId, requesterId: { in: users.map((user) => user.id) } },
      ],
    },
    select: { requesterId: true, addresseeId: true, status: true },
  })
  const byUser = new Map(
    relations.map((relation) => [
      relation.requesterId === userId ? relation.addresseeId : relation.requesterId,
      relation.status,
    ]),
  )
  response.json({
    users: users.map((user) => ({
      ...user,
      relationship: byUser.get(user.id) ?? 'NONE',
    })),
  })
})

router.post('/friends/requests', async (request, response) => {
  const parsed = z.object({ userId: z.string().uuid() }).safeParse(request.body)
  if (!parsed.success || parsed.data.userId === request.userId) {
    response.status(400).json({ error: 'Jogador inválido.', code: 'INVALID_FRIEND' })
    return
  }
  const requesterId = request.userId!
  const addresseeId = parsed.data.userId
  const target = await prisma.user.findUnique({ where: { id: addresseeId }, select: { id: true } })
  if (!target) {
    response.status(404).json({ error: 'Jogador não encontrado.', code: 'USER_NOT_FOUND' })
    return
  }
  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId, addresseeId },
        { requesterId: addresseeId, addresseeId: requesterId },
      ],
    },
  })
  if (existing?.status === 'ACCEPTED') {
    response.status(409).json({ error: 'Vocês já são amigos.', code: 'ALREADY_FRIENDS' })
    return
  }
  if (existing?.status === 'PENDING' && existing.requesterId === requesterId) {
    response.status(409).json({ error: 'Solicitação já enviada.', code: 'REQUEST_EXISTS' })
    return
  }
  if (existing?.status === 'PENDING' && existing.addresseeId === requesterId) {
    const accepted = await prisma.friendship.update({
      where: { id: existing.id },
      data: { status: 'ACCEPTED' },
    })
    response.json({ friendship: accepted, accepted: true })
    return
  }
  const friendship = await prisma.friendship.create({ data: { requesterId, addresseeId } })
  response.status(201).json({ friendship, accepted: false })
})

router.post('/friends/requests/:requestId/accept', async (request, response) => {
  const requestId = request.params.requestId
  const friendship = await prisma.friendship.findFirst({
    where: { id: requestId, addresseeId: request.userId!, status: 'PENDING' },
  })
  if (!friendship) {
    response.status(404).json({ error: 'Solicitação não encontrada.', code: 'REQUEST_NOT_FOUND' })
    return
  }
  const accepted = await prisma.friendship.update({
    where: { id: friendship.id },
    data: { status: 'ACCEPTED' },
  })
  response.json({ friendship: accepted })
})

router.delete('/friends/requests/:requestId', async (request, response) => {
  const requestId = request.params.requestId
  const friendship = await prisma.friendship.findFirst({
    where: {
      id: requestId,
      OR: [{ requesterId: request.userId! }, { addresseeId: request.userId! }],
    },
  })
  if (!friendship) {
    response.status(404).json({ error: 'Solicitação não encontrada.', code: 'REQUEST_NOT_FOUND' })
    return
  }
  await prisma.friendship.delete({ where: { id: friendship.id } })
  response.status(204).end()
})

export default router
