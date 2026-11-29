import './env.js'
import jwt from 'jsonwebtoken'
import type { CookieOptions, Response } from 'express'

export const SESSION_COOKIE = 'retro_arcade_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

function secret(): string {
  const value = process.env.JWT_SECRET
  if (!value || value.length < 32) throw new Error('AUTH_NOT_CONFIGURED')
  return value
}

export function createSessionToken(userId: string): string {
  return jwt.sign({ sub: userId }, secret(), { expiresIn: '7d', issuer: 'retro-arcade' })
}

export function createSocketToken(userId: string): string {
  return jwt.sign({ sub: userId, purpose: 'socket' }, secret(), {
    expiresIn: '10m',
    issuer: 'retro-arcade',
  })
}

export function readSessionToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, secret(), { issuer: 'retro-arcade' })
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
  maxAge: SESSION_TTL_MS,
}

export function setSessionCookie(response: Response, token: string): void {
  response.cookie(SESSION_COOKIE, token, cookieOptions)
}

export function clearSessionCookie(response: Response): void {
  response.clearCookie(SESSION_COOKIE, { ...cookieOptions, maxAge: undefined })
}
