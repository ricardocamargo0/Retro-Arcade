/**
 * RESPONSABILIDADE: Controles de toque reutilizáveis. Evita duplicar botões direcionais e horizontais entre jogos.
 */

type FourWayTouchControlsProps = {
  onUp: () => void
  onLeft: () => void
  onDown: () => void
  onRight: () => void
}

/** Direcional oficial de quatro direções: mesma estrutura e aparência do Snake. */
export function FourWayTouchControls({ onUp, onLeft, onDown, onRight }: FourWayTouchControlsProps) {
  return (
    <div className="dpad game-dpad" aria-label="Controles direcionais">
      <button onClick={onUp} aria-label="Cima">
        ↑
      </button>
      <div>
        <button onClick={onLeft} aria-label="Esquerda">
          ←
        </button>
        <button onClick={onDown} aria-label="Baixo">
          ↓
        </button>
        <button onClick={onRight} aria-label="Direita">
          →
        </button>
      </div>
    </div>
  )
}

type HorizontalTouchControlsProps = {
  onLeftDown: () => void
  onRightDown: () => void
  onRelease: () => void
  label?: string
  className?: string
}

/** Controles oficiais esquerda/direita: mesma estrutura e interação do Pong. */
export function HorizontalTouchControls({
  onLeftDown,
  onRightDown,
  onRelease,
  label,
  className = '',
}: HorizontalTouchControlsProps) {
  return (
    <div
      className={`pong-touch-controls ${className}`.trim()}
      aria-label={label || 'Controles de movimento'}
    >
      {label && <span>{label}</span>}
      <button
        onPointerDown={onLeftDown}
        onPointerUp={onRelease}
        onPointerLeave={onRelease}
        onPointerCancel={onRelease}
        aria-label="Mover para a esquerda"
      >
        ◀
      </button>
      <button
        onPointerDown={onRightDown}
        onPointerUp={onRelease}
        onPointerLeave={onRelease}
        onPointerCancel={onRelease}
        aria-label="Mover para a direita"
      >
        ▶
      </button>
    </div>
  )
}
