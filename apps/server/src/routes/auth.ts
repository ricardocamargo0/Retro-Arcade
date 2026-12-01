/**
 * RESPONSABILIDADE: Rotas de autenticação. Validam cadastro/login, protegem tentativas e gerenciam a sessão do usuário.
 */

import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { prisma } from '../lib/prisma.js'
import {
  clearSessionCookie,
  createSessionToken,
  createSocketToken,
  SESSION_COOKIE,
  setSessionCookie,
} from '../lib/session.js'
import { requireAuth } from '../middleware/require-auth.js'
import { requireDatabase } from '../middleware/require-database.js'

const router = Router()
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde alguns minutos.', code: 'RATE_LIMITED' },
})
const registerSchema = z.object({
  displayName: z.string().trim().min(2).max(30),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(72),
})
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
})
const publicUser = (user: {
  id: string
  displayName: string
  email: string | null
  createdAt: Date
}) => ({
  id: user.id,
  displayName: user.displayName,
  email: user.email,
  createdAt: user.createdAt,
})

router.post('/logout', (_request, response) => {
  clearSessionCookie(response)
  response.status(204).end()
})

router.use((request, response, next) => {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    response.status(503).json({
      error: 'Configure JWT_SECRET com pelo menos 32 caracteres.',
      code: 'AUTH_NOT_CONFIGURED',
    })
    return
  }
  next()
})
router.use(requireDatabase)

router.post('/register', authLimiter, async (request, response) => {
  const parsed = registerSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({
      error: 'Confira nome, e-mail e senha (mínimo de 10 caracteres).',
      code: 'INVALID_INPUT',
    })
    return
  }
  const { displayName, password } = parsed.data
  const email = parsed.data.email.toLowerCase()
  if (Buffer.byteLength(password, 'utf8') > 72) {
    response
      .status(400)
      .json({ error: 'A senha excede o limite permitido.', code: 'INVALID_INPUT' })
    return
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({ data: { displayName, email, passwordHash } })
    setSessionCookie(response, createSessionToken(user.id))
    response.status(201).json({ user: publicUser(user) })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      response.status(409).json({ error: 'Este e-mail já possui uma conta.', code: 'EMAIL_IN_USE' })
      return
    }
    console.error('[auth/register]', error)
    response.status(500).json({ error: 'Não foi possível criar a conta.', code: 'INTERNAL_ERROR' })
  }
})

router.post('/login', authLimiter, async (request, response) => {
  const parsed = loginSchema.safeParse(request.body)
  if (!parsed.success || Buffer.byteLength(parsed.data.password, 'utf8') > 72) {
    response
      .status(400)
      .json({ error: 'Informe um e-mail e uma senha válidos.', code: 'INVALID_INPUT' })
    return
  }
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } })
  const valid = user?.passwordHash
    ? await bcrypt.compare(parsed.data.password, user.passwordHash)
    : false
  if (!user || !valid) {
    response.status(401).json({ error: 'E-mail ou senha incorretos.', code: 'INVALID_CREDENTIALS' })
    return
  }
  setSessionCookie(response, createSessionToken(user.id))
  response.json({ user: publicUser(user) })
})

router.get('/socket-token', requireAuth, (request, response) => {
  response.json({ token: createSocketToken(request.userId!) })
})

router.get('/me', requireAuth, async (request, response) => {
  const user = await prisma.user.findUnique({
    where: { id: request.userId! },
    select: { id: true, displayName: true, email: true, createdAt: true },
  })
  if (!user) {
    clearSessionCookie(response)
    response.status(401).json({ error: 'Conta não encontrada.', code: 'UNAUTHENTICATED' })
    return
  }
  response.json({ user })
})

export default router
