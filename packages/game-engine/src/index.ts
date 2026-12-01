/**
 * RESPONSABILIDADE: Base comum para jogos. Define ciclo de vida, interfaces de runtime, direções e utilitários de grade.
 */

export type GameRuntimeState = 'ready' | 'running' | 'paused' | 'finished'

export interface GameRuntimeContext {
  container: HTMLElement
  onStateChange: (state: GameRuntimeState) => void
}

export interface GameRuntime {
  start(): void
  pause(): void
  resume(): void
  destroy(): void
}

export interface GameAdapter {
  readonly id: string
  mount(context: GameRuntimeContext): GameRuntime
}

export type GridPoint = Readonly<{ x: number; y: number }>
export type Direction = 'up' | 'down' | 'left' | 'right'

export const DIRECTION_VECTORS: Record<Direction, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    DIRECTION_VECTORS[a].x + DIRECTION_VECTORS[b].x === 0 &&
    DIRECTION_VECTORS[a].y + DIRECTION_VECTORS[b].y === 0
  )
}

export function nextGridPoint(point: GridPoint, direction: Direction): GridPoint {
  const vector = DIRECTION_VECTORS[direction]
  return { x: point.x + vector.x, y: point.y + vector.y }
}
