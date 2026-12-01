/**
 * RESPONSABILIDADE: Middleware de banco. Impede operações persistentes quando o banco não está disponível.
 */

import type { NextFunction, Request, Response } from 'express'
import { databaseStatus } from '../lib/prisma.js'

export function requireDatabase(_request: Request, response: Response, next: NextFunction): void {
  if (databaseStatus !== 'connected') {
    response.status(503).json({
      error: 'Banco de dados indisponível. Configure DATABASE_URL e reinicie a API.',
      code: 'DATABASE_UNAVAILABLE',
    })
    return
  }
  next()
}
