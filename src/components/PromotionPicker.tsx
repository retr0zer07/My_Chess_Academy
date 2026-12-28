import { defaultPieces } from 'react-chessboard'
import type { PromotionPiece } from '../lib/play'

const OPTIONS: { piece: PromotionPiece; label: string }[] = [
  { piece: 'q', label: 'Dama' },
  { piece: 'r', label: 'Torre' },
  { piece: 'b', label: 'Alfil' },
  { piece: 'n', label: 'Caballo' },
]

export default function PromotionPicker({
  color,
  onChoose,
  onCancel,
}: {
  color: 'white' | 'black'
  onChoose: (piece: PromotionPiece) => void
  onCancel: () => void
}) {
  return (
    <div className="promotion-picker" role="group" aria-label="Elige la pieza de promoción">
      <strong>Promocionar a</strong>
      <div>
        {OPTIONS.map(({ piece, label }) => {
          const Piece = defaultPieces[`${color === 'white' ? 'w' : 'b'}${piece.toUpperCase()}`]
          return (
            <button type="button" key={piece} onClick={() => onChoose(piece)}>
              {Piece && <span aria-hidden="true">{Piece({ svgStyle: { display: 'block' } })}</span>}
              {label}
            </button>
          )
        })}
        <button type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  )
}
