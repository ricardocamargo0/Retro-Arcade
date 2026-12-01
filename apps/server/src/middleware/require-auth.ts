/**
 * RESPONSABILIDADE: Middleware de autenticação. Confere a sessão antes de liberar uma rota protegida.
 */

import type { NextFunction, Request, Response } from 'express'
import { SESSION_COOKIE, readSessionToken } from '../lib/session.js'

declare global {
  namespace Express {
    interface Request {
      userId?: string
    }
  }
}

export function requireAuth(request: Request, response: Response, next: NextFunction): void {
  const token = request.cookies?.[SESSION_COOKIE]
  const userId = typeof token === 'string' ? readSessionToken(token) : null
  if (!userId) {
    response.status(401).json({ error: 'Sessão inválida ou expirada.', code: 'UNAUTHENTICATED' })
    return
  }
  request.userId = userId
  next()
}
