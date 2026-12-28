import type { MouseEvent } from 'react'
import { evaluationText, whiteEvaluation, whiteShare } from '../lib/evaluation'
import type { MoveAssessment, PlayerColor } from '../types'

export function EvaluationBar({
  score,
  orientation,
}: {
  score: number
  orientation: PlayerColor
}) {
  return (
    <div
      className={`evaluation-bar evaluation-bar--${orientation}`}
      role="img"
      aria-label={`Evaluación para blancas: ${evaluationText(score)}`}
    >
      <span style={{ height: `${whiteShare(score)}%` }} />
    </div>
  )
}

export function EvaluationGraph({
  moves,
  selectedIndex,
  playerColor,
  onSelect,
}: {
  moves: MoveAssessment[]
  selectedIndex: number
  playerColor: PlayerColor
  onSelect: (index: number) => void
}) {
  const position = (index: number) => ((index + 0.5) / moves.length) * 100
  const points = moves.map((move, index) => ({
    x: position(index),
    y: 100 - whiteShare(whiteEvaluation(move, 'after')),
  }))
  const line = [
    `0,${100 - whiteShare(whiteEvaluation(moves[0], 'before'))}`,
    ...points.map(({ x, y }) => `${x},${y}`),
    `100,${points[points.length - 1].y}`,
  ].join(' ')

  function selectAt(event: MouseEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const index = Math.floor(((event.clientX - left) / width) * moves.length)
    onSelect(Math.max(0, Math.min(moves.length - 1, index)))
  }

  return (
    <figure className="evaluation-graph">
      <figcaption>
        <strong>Evolución de la partida</strong>
        <span>Arriba, ventaja blanca · toca para ir a la jugada</span>
      </figcaption>
      <div
        className="evaluation-graph__plot"
        role="img"
        aria-label="Gráfica de la evaluación jugada a jugada"
        onClick={selectAt}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={`0,100 ${line} 100,100`} />
          <line x1="0" y1="50" x2="100" y2="50" />
        </svg>
        <i className="evaluation-graph__cursor" style={{ left: `${position(selectedIndex)}%` }} />
        {moves.map((move, index) =>
          move.color === playerColor && ['mistake', 'blunder'].includes(move.verdict) ? (
            <i
              key={move.ply}
              className={`evaluation-graph__dot evaluation-graph__dot--${move.verdict}`}
              style={{ left: `${points[index].x}%`, top: `${points[index].y}%` }}
            />
          ) : null,
        )}
      </div>
    </figure>
  )
}
