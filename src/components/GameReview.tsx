import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { defaultPieces } from 'react-chessboard'
import { EvaluationBar, EvaluationGraph } from './Evaluation'
import { Icon } from './Icons'
import { evaluationText, whiteEvaluation } from '../lib/evaluation'
import { explainMove, uciToSan } from '../lib/review'
import type { GameAnalysis, MoveAssessment } from '../types'

interface GameReviewProps {
  analysis: GameAnalysis
  username: string
  initialPly?: number
  onClose: () => void
}

const verdictLabels: Record<MoveAssessment['verdict'], string> = {
  excellent: 'Excelente',
  good: 'Buena',
  inaccuracy: 'Imprecisión',
  mistake: 'Error',
  blunder: 'Grave',
}

const categoryLabels = {
  mate: 'Red de mate',
  'hanging-piece': 'Material colgado',
  'forcing-attack': 'Ataque forzado',
  'missed-capture': 'Captura desaprovechada',
  'king-safety': 'Seguridad del rey',
  tempo: 'Tiempo y coordinación',
  opening: 'Desarrollo',
  endgame: 'Técnica de final',
  position: 'Decisión posicional',
  accurate: 'Jugada precisa',
} as const

export function ChessBoard({
  fen,
  orientation,
  playedMove,
  bestMove,
  playedVerdict,
  showPlayedHighlights,
  showBestHighlights,
  showPlayedArrow,
  showBestArrow,
}: {
  fen: string
  orientation: 'white' | 'black'
  playedMove?: string
  bestMove?: string
  playedVerdict?: MoveAssessment['verdict']
  showPlayedHighlights?: boolean
  showBestHighlights?: boolean
  showPlayedArrow?: boolean
  showBestArrow?: boolean
}) {
  const chess = useMemo(() => new Chess(fen), [fen])
  const rows = chess.board()
  const files = orientation === 'white'
    ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
  const ranks = orientation === 'white' ? ['8', '7', '6', '5', '4', '3', '2', '1'] : ['1', '2', '3', '4', '5', '6', '7', '8']
  const bestSquares = [bestMove?.slice(0, 2), bestMove?.slice(2, 4)]
  const playedSquares = [playedMove?.slice(0, 2), playedMove?.slice(2, 4)]
  const playedFrom = playedMove?.slice(0, 2)
  const playedTo = playedMove?.slice(2, 4)
  const bestFrom = bestMove?.slice(0, 2)
  const bestTo = bestMove?.slice(2, 4)
  const sameMove = playedMove?.slice(0, 4) === bestMove?.slice(0, 4)
  const playedKind =
    playedVerdict === 'blunder'
      ? 'grave'
      : playedVerdict === 'mistake'
        ? 'error'
        : sameMove
          ? 'correct'
          : 'played'

  function squareCenter(square?: string): { x: number; y: number } | undefined {
    if (!square || !/^[a-h][1-8]$/.test(square)) return undefined
    const fileIndex = files.indexOf(square[0])
    const rankIndex = ranks.indexOf(square[1])
    if (fileIndex < 0 || rankIndex < 0) return undefined
    return { x: fileIndex + 0.5, y: rankIndex + 0.5 }
  }

  const arrows = [
    showPlayedArrow && playedMove
      ? { from: squareCenter(playedFrom), to: squareCenter(playedTo), kind: playedKind, id: 'played' }
      : undefined,
    showBestArrow && bestMove && !sameMove
      ? { from: squareCenter(bestFrom), to: squareCenter(bestTo), kind: 'best', id: 'best' }
      : undefined,
  ].filter((arrow): arrow is NonNullable<typeof arrow> => Boolean(arrow?.from && arrow?.to))

  return (
    <div className="chessboard" aria-label={`Tablero de ajedrez, orientación de ${orientation}`}>
      {ranks.map((rank, visualRow) =>
        files.map((file, visualColumn) => {
          const row = orientation === 'white' ? visualRow : 7 - visualRow
          const column = orientation === 'white' ? visualColumn : 7 - visualColumn
          const piece = rows[row][column]
          const square = `${file}${rank}`
          const isLight = (visualRow + visualColumn) % 2 === 0
          const classNames = [
            'board-square',
            isLight ? 'board-square--light' : 'board-square--dark',
            showPlayedHighlights && playedSquares.includes(square) ? `board-square--played-${playedKind}` : '',
            showBestHighlights && bestSquares.includes(square) ? 'board-square--best' : '',
            showPlayedHighlights && playedFrom === square ? `board-square--from board-square--from-${playedKind}` : '',
            showPlayedHighlights && playedTo === square ? `board-square--to board-square--to-${playedKind}` : '',
            showBestHighlights && bestFrom === square && !sameMove ? 'board-square--best-from' : '',
            showBestHighlights && bestTo === square && !sameMove ? 'board-square--best-to' : '',
          ].filter(Boolean).join(' ')

          return (
            <div className={classNames} key={square} aria-label={square}>
              {visualColumn === 0 && <span className="rank-label">{rank}</span>}
              {visualRow === 7 && <span className="file-label">{file}</span>}
              {piece && (() => {
                const Piece = defaultPieces[`${piece.color}${piece.type.toUpperCase()}`]
                return Piece ? <span className="piece-svg">{Piece({ svgStyle: { display: 'block' } })}</span> : null
              })()}
              {showBestHighlights && bestSquares[1] === square && !sameMove && (
                <span className="best-marker">Mejor</span>
              )}
            </div>
          )
        }),
      )}
      {arrows.length > 0 && (
        <svg className="move-arrows" viewBox="0 0 8 8" aria-hidden="true">
          {arrows.map((arrow) => (
            <g className={`move-arrow move-arrow--${arrow.kind}`} key={arrow.id}>
              <defs>
                <marker id={`arrow-${arrow.id}`} markerWidth="3" markerHeight="3" refX="2.5" refY="1.5" orient="auto" markerUnits="strokeWidth">
                  <path d="M0,0 L3,1.5 L0,3 Z" />
                </marker>
              </defs>
              <line
                x1={arrow.from!.x}
                y1={arrow.from!.y}
                x2={arrow.to!.x}
                y2={arrow.to!.y}
                markerEnd={`url(#arrow-${arrow.id})`}
              />
              <circle cx={arrow.from!.x} cy={arrow.from!.y} r=".055" />
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}

export default function GameReview({
  analysis,
  username,
  initialPly,
  onClose,
}: GameReviewProps) {
  const isWhite = analysis.white.username.toLocaleLowerCase() === username.toLocaleLowerCase()
  const playerColor = isWhite ? 'white' : 'black'
  const userMoves = analysis.moves.filter((move) => move.color === playerColor)
  const errors = userMoves.filter((move) =>
    ['inaccuracy', 'mistake', 'blunder'].includes(move.verdict),
  )
  const firstIndex = Math.max(
    0,
    initialPly
      ? analysis.moves.findIndex((move) => move.ply === initialPly)
      : analysis.moves.findIndex((move) => errors.some((error) => error.ply === move.ply)),
  )
  const [moveIndex, setMoveIndex] = useState(firstIndex)
  const [viewMode, setViewMode] = useState<'before' | 'played' | 'best'>('before')
  const [orientation, setOrientation] = useState<'white' | 'black'>(playerColor)
  const [showArrows, setShowArrows] = useState(false)
  const moveListRef = useRef<HTMLElement>(null)
  const currentMove = analysis.moves[moveIndex]
  const lesson = explainMove(currentMove)
  const playedSan = currentMove.san
  const bestMoveSan = uciToSan(currentMove.fenBefore, currentMove.bestMove)
  const bestFen = useMemo(() => {
    try {
      const bestPosition = new Chess(currentMove.fenBefore)
      bestPosition.move({
        from: currentMove.bestMove.slice(0, 2),
        to: currentMove.bestMove.slice(2, 4),
        promotion: currentMove.bestMove[4],
      })
      return bestPosition.fen()
    } catch {
      return currentMove.fenBefore
    }
  }, [currentMove])
  const displayedFen =
    viewMode === 'played'
      ? currentMove.fenAfter
      : viewMode === 'best'
        ? bestFen
        : currentMove.fenBefore
  const displayedScore = whiteEvaluation(currentMove, viewMode === 'played' ? 'after' : 'before')
  const isMyMove = currentMove.color === playerColor
  const isError = ['inaccuracy', 'mistake', 'blunder'].includes(currentMove.verdict)

  useEffect(() => {
    const overlay = document.querySelector<HTMLElement>('.review-overlay')
    if (overlay) overlay.scrollTop = 0
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft') {
        setMoveIndex((index) => Math.max(0, index - 1))
        setViewMode('before')
      }
      if (event.key === 'ArrowRight') {
        setMoveIndex((index) => Math.min(analysis.moves.length - 1, index + 1))
        setViewMode('before')
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [analysis.moves.length, onClose])

  useEffect(() => {
    const selected = moveListRef.current?.querySelector<HTMLButtonElement>('.move-entry--selected')
    const list = moveListRef.current?.querySelector<HTMLElement>('.move-list')
    if (!selected || !list) return
    const top = selected.offsetTop
    const bottom = top + selected.offsetHeight
    if (top < list.scrollTop) list.scrollTop = top
    if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight
    }
  }, [moveIndex])

  function selectMove(index: number) {
    setMoveIndex(index)
    setViewMode('before')
  }

  const moveRows = Array.from(
    { length: Math.ceil(analysis.moves.length / 2) },
    (_, index) => ({
      number: index + 1,
      white: analysis.moves[index * 2],
      black: analysis.moves[index * 2 + 1],
    }),
  )

  return (
    <div className="review-overlay" role="dialog" aria-modal="true" aria-labelledby="review-title">
      <div className="review-panel">
        <header className="review-header">
          <div>
            <span className="eyebrow review-eyebrow">REVISIÓN GUIADA</span>
            <h2 id="review-title">{analysis.white.username} vs {analysis.black.username}</h2>
            <p>{analysis.engine} · profundidad {analysis.depth} · análisis local</p>
          </div>
          <button className="review-close" type="button" onClick={onClose} aria-label="Cerrar revisión">
            <Icon name="cross" />
          </button>
        </header>

        <div className="review-layout">
          <aside className="move-navigator" ref={moveListRef} aria-label="Lista de movimientos">
            <div className="move-navigator__heading">
              <div>
                <span>PARTIDA</span>
                <strong>{analysis.moves.length} jugadas</strong>
              </div>
              <span className="move-navigator__legend">
                <i /> Tus errores
              </span>
            </div>
            <div className="move-list">
              {moveRows.map((row) => (
                <div className="move-list-row" key={row.number}>
                  <span className="move-list-number">{row.number}.</span>
                  {[row.white, row.black].map((move) =>
                    move ? (
                      <button
                        key={move.ply}
                        type="button"
                        className={[
                          'move-entry',
                          move.ply - 1 === moveIndex ? 'move-entry--selected' : '',
                          move.color === playerColor &&
                          ['inaccuracy', 'mistake', 'blunder'].includes(move.verdict)
                            ? `move-entry--${move.verdict}`
                            : '',
                        ].filter(Boolean).join(' ')}
                        onClick={() => selectMove(move.ply - 1)}
                        title={`${move.moveNumber}${move.color === 'black' ? '…' : '.'} ${move.san} — ${verdictLabels[move.verdict]}`}
                      >
                        <span>{move.san}</span>
                        {move.color === playerColor && move.verdict === 'blunder' ? (
                          <b aria-label="Error grave">??</b>
                        ) : move.color === playerColor && move.verdict === 'mistake' ? (
                          <b aria-label="Error">?</b>
                        ) : move.color === playerColor && move.verdict === 'inaccuracy' ? (
                          <b aria-label="Imprecisión">!</b>
                        ) : null}
                      </button>
                    ) : <span className="move-entry move-entry--empty" key={`empty-${row.number}`} />,
                  )}
                </div>
              ))}
            </div>
          </aside>

          <div className="board-column">
            <div className="board-toolbar">
              <div className="evaluation-chip">
                <strong>{evaluationText(displayedScore)}</strong>
                <span>para blancas</span>
              </div>
              <button
                type="button"
                onClick={() => setOrientation((value) => value === 'white' ? 'black' : 'white')}
              >
                <Icon name="rotate" /> Girar tablero
              </button>
              <button
                type="button"
                className={showArrows ? 'active' : ''}
                onClick={() => setShowArrows((visible) => !visible)}
                aria-pressed={showArrows}
              >
                {showArrows ? 'Ocultar flechas' : 'Mostrar flechas'}
              </button>
            </div>

            <div className="board-move-context">
              <span className={`board-view-dot board-view-dot--${viewMode}`} />
              <div>
                <strong>
                  {currentMove.moveNumber}{currentMove.color === 'black' ? '…' : '.'}{' '}
                  {viewMode === 'best' ? bestMoveSan : playedSan}
                </strong>
                <span>
                  {viewMode === 'before'
                    ? `Antes de mover · recomendación: ${bestMoveSan}`
                    : viewMode === 'played'
                      ? `Jugada realizada: ${currentMove.uci.slice(0, 2)} → ${currentMove.uci.slice(2, 4)}`
                      : `Jugada correcta: ${currentMove.bestMove.slice(0, 2)} → ${currentMove.bestMove.slice(2, 4)}`}
                </span>
              </div>
              <div className="board-legend">
                <span><i className="legend-correct" /> Mejor</span>
                <span><i className="legend-played" /> Realizada</span>
                <span><i className="legend-error" /> Grave</span>
              </div>
            </div>

            <div className="board-with-evaluation">
              <EvaluationBar score={displayedScore} orientation={orientation} />
              <ChessBoard
                fen={displayedFen}
                orientation={orientation}
                playedMove={currentMove.uci}
                bestMove={currentMove.bestMove}
                playedVerdict={currentMove.verdict}
                showPlayedHighlights={viewMode !== 'best'}
                showBestHighlights={viewMode !== 'played'}
                showPlayedArrow={showArrows && viewMode !== 'best'}
                showBestArrow={showArrows && viewMode !== 'played'}
              />
            </div>

            <div className="board-controls">
              <button
                type="button"
                onClick={() => selectMove(Math.max(0, moveIndex - 1))}
                disabled={moveIndex === 0}
                aria-label="Movimiento anterior"
              >
                ←
              </button>
              <button
                type="button"
                className={viewMode === 'before' ? 'active' : ''}
                onClick={() => setViewMode('before')}
              >
                Posición anterior
              </button>
              <button
                type="button"
                className={viewMode === 'played' ? 'active' : ''}
                onClick={() => setViewMode('played')}
              >
                Tu jugada
              </button>
              <button
                type="button"
                className={viewMode === 'best' ? 'active active--best' : ''}
                onClick={() => setViewMode('best')}
              >
                Jugada correcta
              </button>
              <button
                type="button"
                onClick={() => selectMove(Math.min(analysis.moves.length - 1, moveIndex + 1))}
                disabled={moveIndex === analysis.moves.length - 1}
                aria-label="Movimiento siguiente"
              >
                →
              </button>
            </div>

            <EvaluationGraph
              moves={analysis.moves}
              selectedIndex={moveIndex}
              playerColor={playerColor}
              onSelect={selectMove}
            />
          </div>

          <aside className="lesson-column">
            <div className={`verdict-card verdict-card--${currentMove.verdict}`}>
              <span className={`verdict verdict--${currentMove.verdict}`}>
                {verdictLabels[currentMove.verdict]}
              </span>
              <span>{isMyMove ? 'Tu jugada' : 'Jugada rival'}</span>
              <h3>
                {currentMove.moveNumber}{currentMove.color === 'black' ? '…' : '.'} {playedSan}
              </h3>
              <p>
                Pérdida práctica:{' '}
                <strong>{Math.round(currentMove.qualityDrop * 100)}%</strong>
                {' · '}
                {(currentMove.centipawnLoss / 100).toFixed(2)} puntos
              </p>
              <div className={`confidence confidence--${currentMove.confidence}`}>
                Confianza {currentMove.confidence === 'high' ? 'alta' : currentMove.confidence === 'medium' ? 'media' : 'limitada'} ·
                {' '}evaluación directa de {playedSan}
              </div>
            </div>

            <div className="best-move-card">
              <span>Stockfish recomienda</span>
              <strong>{bestMoveSan}</strong>
              <button type="button" onClick={() => setViewMode('best')}>
                Mostrar jugada correcta
              </button>
              <code>{lesson.bestLineSan || currentMove.principalVariation || currentMove.bestMove}</code>
            </div>

            <section className="alternatives-card">
              <div>
                <span>ALTERNATIVAS COMPARADAS</span>
                <strong>MultiPV 3 + tu jugada</strong>
              </div>
              {currentMove.alternatives.slice(0, 4).map((alternative) => (
                <button
                  key={`${alternative.rank}-${alternative.move}`}
                  type="button"
                  className={alternative.move === currentMove.uci ? 'played-alternative' : ''}
                  onClick={() => {
                    if (alternative.move === currentMove.bestMove) setViewMode('best')
                  }}
                >
                  <span>{alternative.rank}</span>
                  <strong>{alternative.san}</strong>
                  <code>{alternative.pvSan}</code>
                  <b>
                    {alternative.mate !== null
                      ? `M${Math.abs(alternative.mate)}`
                      : `${alternative.evaluation >= 0 ? '+' : ''}${(alternative.evaluation / 100).toFixed(2)}`}
                  </b>
                  {alternative.move === currentMove.uci && <i>Jugaste esta</i>}
                </button>
              ))}
            </section>

            <section className="lesson-card">
              <span className={`lesson-category lesson-category--${lesson.category}`}>
                {categoryLabels[lesson.category]}
              </span>
              <h3>{lesson.title}</h3>
              <div className="move-comparison">
                <div>
                  <span>Realizaste</span>
                  <strong>{playedSan}</strong>
                </div>
                <div className="move-comparison__arrow">→</div>
                <div>
                  <span>{isError ? 'Era correcto' : 'Stockfish prefiere'}</span>
                  <strong>{bestMoveSan}</strong>
                </div>
              </div>
              <h4>{isError ? 'Por qué fue mala' : 'Valoración de la jugada'}</h4>
              <p>{lesson.problem}</p>
              <div className="lesson-consequence">
                <h4>{isError ? 'Consecuencia concreta' : 'Resultado'}</h4>
                <p>{lesson.consequence}</p>
              </div>
              <div>
                <h4>Cómo mejorar</h4>
                <p>{lesson.recommendation}</p>
              </div>
              <div>
                <h4>Entrena esta posición</h4>
                <p>{lesson.exercise}</p>
              </div>
            </section>

            {errors.length > 0 && (
              <div className="review-error-nav">
                <span>{errors.length} errores tuyos</span>
                {errors.map((move) => (
                  <button
                    key={move.ply}
                    type="button"
                    className={move.ply === currentMove.ply ? 'active' : ''}
                    onClick={() => selectMove(move.ply - 1)}
                  >
                    {move.moveNumber}{move.color === 'black' ? '…' : '.'} {move.san}
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
