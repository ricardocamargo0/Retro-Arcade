/**
 * RESPONSABILIDADE: Acesso ao banco. Exporta o Prisma Client e mantém o estado de disponibilidade da conexão.
 */

import './env.js'
import { PrismaClient } from '@prisma/client'

export const prisma = new PrismaClient()
export type DatabaseStatus = 'not_configured' | 'connected' | 'unavailable'
export let databaseStatus: DatabaseStatus = process.env.DATABASE_URL
  ? 'unavailable'
  : 'not_configured'

export async function connectDatabase(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    databaseStatus = 'not_configured'
    console.warn('[retro-arcade-api] DATABASE_URL ausente; persistência desabilitada.')
    return
  }
  try {
    await prisma.$connect()
    databaseStatus = 'connected'
    await Promise.all([
      prisma.game.upsert({
        where: { id: 'snake' },
        create: { id: 'snake', slug: 'snake', title: 'Snake', enabled: true },
        update: { enabled: true },
      }),
      prisma.game.upsert({
        where: { id: 'pong' },
        create: { id: 'pong', slug: 'pong', title: 'Pong', enabled: true },
        update: { enabled: true },
      }),
    ])
    console.info('[retro-arcade-api] PostgreSQL conectado.')
  } catch (error) {
    databaseStatus = 'unavailable'
    console.error(
      '[retro-arcade-api] Falha ao conectar PostgreSQL:',
      error instanceof Error ? error.message : error,
    )
  }
}
