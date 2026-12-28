import { Chess } from 'chess.js'
import { useMemo, useState } from 'react'
import { defaultPieces } from 'react-chessboard'
import { Icon, LogoMark } from './Icons'
import PromotionPicker from './PromotionPicker'
import { isPromotionMove, type PromotionPiece } from '../lib/play'
import { explainMove, uciToSan } from '../lib/review'
import {
  createTrainingExercises,
  updateTrainingRecord,
  validateTrainingMove,
} from '../lib/training'
import { getTrainingProgress, saveTrainingProgress } from '../lib/storage'
import type { GameAnalysis } from '../types'
import type { Square } from 'chess.js'

function TrainingBoard({
  fen,
  selected,
  destinations,
  orientation,
  onSelect,
  disabled,
}: {
  fen: string
  selected?: string
  destinations: string[]
  orientation: 'white' | 'black'
  onSelect: (square: string) => void
  disabled: boolean
}) {
  const game = useMemo(() => new Chess(fen), [fen])
  const board = game.board()
  const squares = board.flatMap((row, rowIndex) =>
    row.map((piece, columnIndex) => ({ piece, rowIndex, columnIndex })),
  )
  const orderedSquares = orientation === 'white'
    ? squares
    : squares.reverse()
  return (
    <div className="training-board">
      {orderedSquares.map(({ piece, rowIndex, columnIndex }, visualIndex) => {
          const file = 'abcdefgh'[columnIndex]
          const rank = 8 - rowIndex
          const square = `${file}${rank}`
          const isLight = (Math.floor(visualIndex / 8) + visualIndex % 8) % 2 === 0
          return (
            <button
              type="button"
              key={square}
              className={[
                'training-square',
                isLight ? 'play-square--light' : 'play-square--dark',
                selected === square ? 'play-square--selected' : '',
                destinations.includes(square) ? 'training-square--legal' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => onSelect(square)}
              disabled={disabled}
              aria-label={`${square}${piece ? `, pieza ${piece.color === 'w' ? 'blanca' : 'negra'}` : ''}`}
            >
              {visualIndex % 8 === 0 && <span className="rank-label">{rank}</span>}
              {visualIndex >= 56 && <span className="file-label">{file}</span>}
              {piece && (() => {
                const Piece = defaultPieces[`${piece.color}${piece.type.toUpperCase()}`]
                return Piece ? <span className="piece-svg">{Piece({ svgStyle: { display: 'block' } })}</span> : null
              })()}
              {destinations.includes(square) && <span className={piece ? 'capture-ring' : 'move-dot'} />}
            </button>
          )
        })}
    </div>
  )
}

export default function TrainingSession({
  games,
  username,
}: {
  games: GameAnalysis[]
  username: string
}) {
  const [progress, setProgress] = useState(() => {
    try { return getTrainingProgress() } catch { return {} }
  })
  const [exerciseIndex, setExerciseIndex] = useState(0)
  const [selected, setSelected] = useState<string>()
  const [promotionTarget, setPromotionTarget] = useState<string>()
  const [attemptedMove, setAttemptedMove] = useState('')
  const [hintLevel, setHintLevel] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [solved, setSolved] = useState(false)
  const [exercises] = useState(() =>
    createTrainingExercises(games, username, progress),
  )
  const exercise = exercises[exerciseIndex]
  const game = useMemo(
    () => exercise ? new Chess(exercise.move.fenBefore) : new Chess(),
    [exercise],
  )
  const destinations = selected
    ? game.moves({ square: selected as Square, verbose: true }).map((move) => move.to)
    : []

  function record(correct: boolean) {
    const next = updateTrainingRecord(progress, exercise.id, correct)
    try { saveTrainingProgress(next) } catch { /* Progress remains usable in memory. */ }
    setProgress(next)
  }

  function attemptMove(from: string, to: string, promotion?: PromotionPiece) {
    const result = validateTrainingMove(exercise, `${from}${to}${promotion ?? ''}`)
    setPromotionTarget(undefined)
    setAttemptedMove(`${from} → ${to}${promotion ? `=${promotion.toUpperCase()}` : ''}`)
    setFeedback(result.feedback)
    record(result.correct)
    if (result.correct) setSolved(true)
    else setSelected(undefined)
  }

  function selectSquare(square: string) {
    if (!exercise || solved) return
    setPromotionTarget(undefined)
    const ownColor = exercise.move.color === 'white' ? 'w' : 'b'
    if (selected && destinations.includes(square as Square)) {
      if (isPromotionMove(game, selected, square)) setPromotionTarget(square)
      else attemptMove(selected, square)
      return
    }
    setSelected(game.get(square as Square)?.color === ownColor ? square : undefined)
  }

  function nextExercise() {
    setExerciseIndex((index) => index + 1)
    setSelected(undefined)
    setPromotionTarget(undefined)
    setAttemptedMove('')
    setHintLevel(0)
    setFeedback('')
    setSolved(false)
  }

  if (!exercise) {
    return (
      <section className="training-empty">
        <span className="training-empty__icon"><LogoMark /></span>
        <h2>{exercises.length ? 'Sesión completada' : 'No hay ejercicios pendientes'}</h2>
        <p>
          Los ejercicios se generan desde tus errores y aparecen de nuevo cuando vence
          su intervalo de repaso. Analiza nuevas partidas para ampliar el banco.
        </p>
        <button type="button" onClick={() => setExerciseIndex(0)}>Volver a revisar</button>
      </section>
    )
  }

  const lesson = explainMove(exercise.move)
  const solutionSan = uciToSan(exercise.move.fenBefore, exercise.solution)
  const hintText =
    hintLevel === 0
      ? exercise.hint
      : hintLevel === 1
        ? `La pieza recomendada sale de ${exercise.solution.slice(0, 2)}.`
        : `La jugada comienza en ${exercise.solution.slice(0, 2)} y termina en ${exercise.solution.slice(2, 4)}.`

  return (
    <section className="training-session">
      <div className="training-session__intro">
        <div>
          <span className="eyebrow">ENTRENAMIENTO PERSONALIZADO</span>
          <h2>Encuentra la jugada antes de verla.</h2>
          <p>Ejercicio {exerciseIndex + 1} de {exercises.length} · posición de tu partida contra {exercise.opponent}</p>
        </div>
        <div className="exercise-counter">
          <strong>{exerciseIndex + 1}</strong>
          <span>/ {exercises.length}</span>
        </div>
      </div>

      <div className="exercise-layout">
        <div>
          <div className="exercise-turn">
            <span>
              <i className={`side-dot side-dot--${exercise.move.color}`} />{' '}
              {exercise.move.color === 'white' ? 'Juegan blancas' : 'Juegan negras'}
            </span>
            <strong>{exercise.prompt}</strong>
          </div>
          <TrainingBoard
            fen={exercise.move.fenBefore}
            selected={selected}
            destinations={destinations}
            orientation={exercise.move.color}
            onSelect={selectSquare}
            disabled={solved}
          />
          {selected && promotionTarget && !solved && (
            <PromotionPicker
              color={exercise.move.color}
              onChoose={(piece) => attemptMove(selected, promotionTarget, piece)}
              onCancel={() => setPromotionTarget(undefined)}
            />
          )}
        </div>

        <aside className="exercise-sidebar">
          <div className="exercise-task">
            <span>INTENTA RESOLVERLO</span>
            <h3>{exercise.move.moveNumber}{exercise.move.color === 'black' ? '…' : '.'} {exercise.move.san}</h3>
            <p>Esta fue tu jugada en la partida. Busca una continuación más fuerte antes de mostrar la ayuda.</p>
          </div>

          {!solved && (
            <button
              type="button"
              className="hint-button"
              onClick={() => setHintLevel((level) => Math.min(2, level + 1))}
              disabled={hintLevel >= 2}
            >
              {hintLevel === 0 ? 'Pista conceptual' : hintLevel === 1 ? 'Pista de casilla' : 'Pistas agotadas'}
            </button>
          )}
          {hintLevel > 0 && !solved && <p className="exercise-hint">{hintText}</p>}

          {feedback && (
            <div className={`exercise-feedback ${solved ? 'exercise-feedback--correct' : 'exercise-feedback--retry'}`} role="status">
              <strong>{solved ? <><Icon name="check" /> Resuelto</> : 'Sigue calculando'}</strong>
              <p>{feedback}</p>
              {attemptedMove && <span>Tu intento: {attemptedMove}</span>}
            </div>
          )}

          {solved && (
            <>
              <div className="exercise-solution">
                <span>JUGADA CLAVE</span>
                <strong>{solutionSan}</strong>
                <p>{lesson.problem}</p>
              </div>
              <div className="exercise-learning">
                <span>QUÉ RECORDAR</span>
                <p>{lesson.recommendation}</p>
              </div>
              <button type="button" className="next-exercise" onClick={nextExercise}>
                Siguiente ejercicio →
              </button>
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
