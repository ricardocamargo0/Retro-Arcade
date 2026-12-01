/**
 * RESPONSABILIDADE: Contratos compartilhados. Define tipos de jogos, salas, jogadores e o catálogo utilizado pelo frontend.
 */

export type GameMode = 'single-player' | 'multiplayer'
export type RoomVisibility = 'public' | 'private'
export type PlayerStatus = 'connected' | 'disconnected'

export interface GameDefinition {
  id: string
  slug: string
  title: string
  description: string
  modes: GameMode[]
  players: { min: number; max: number }
  status: 'planned' | 'in-development' | 'available'
}

export interface RoomSummary {
  id: string
  code: string
  gameId: string
  visibility: RoomVisibility
  currentPlayers: number
  maxPlayers: number
}

export interface PlayerInput {
  sequence: number
  action: string
  payload?: Record<string, unknown>
}

export const GAME_CATALOG: GameDefinition[] = [
  {
    id: 'snake',
    slug: 'snake',
    title: 'Snake',
    description: 'A cobrinha clássica.',
    modes: ['single-player'],
    players: { min: 1, max: 1 },
    status: 'available',
  },
  {
    id: 'maze-chaser',
    slug: 'maze-chaser',
    title: 'Maze Chaser',
    description: 'Fuja pelo labirinto e colete pontos.',
    modes: ['single-player'],
    players: { min: 1, max: 1 },
    status: 'available',
  },
  {
    id: 'tetris',
    slug: 'tetris',
    title: 'Tetris',
    description: 'Encaixe as peças e limpe as linhas.',
    modes: ['single-player', 'multiplayer'],
    players: { min: 1, max: 2 },
    status: 'available',
  },
  {
    id: 'pong',
    slug: 'pong',
    title: 'Pong',
    description: 'O duelo clássico de raquetes para dois no mesmo teclado.',
    modes: ['multiplayer'],
    players: { min: 2, max: 2 },
    status: 'available',
  },
  {
    id: 'space-invaders',
    slug: 'space-invaders',
    title: 'Space Invaders',
    description: 'Defenda a Terra de ondas alienígenas.',
    modes: ['single-player'],
    players: { min: 1, max: 1 },
    status: 'available',
  },
  {
    id: 'breakout',
    slug: 'breakout',
    title: 'Breakout',
    description: 'Destrua todos os blocos.',
    modes: ['single-player'],
    players: { min: 1, max: 1 },
    status: 'available',
  },
  {
    id: 'bomber-arena',
    slug: 'bomber-arena',
    title: 'Bomber Arena',
    description: 'Uma arena explosiva para até quatro pessoas.',
    modes: ['multiplayer'],
    players: { min: 2, max: 4 },
    status: 'available',
  },
  {
    id: 'asteroids',
    slug: 'asteroids',
    title: 'Asteroids',
    description: 'Pilote sua nave em um campo de asteroides.',
    modes: ['single-player'],
    players: { min: 1, max: 1 },
    status: 'available',
  },
]
export * from './profile-progress.js'
