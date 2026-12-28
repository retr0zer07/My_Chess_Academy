import { useEffect, useMemo, useRef, useState } from 'react'
import { defaultPieces } from 'react-chessboard'
import { LogoMark } from './Icons'
import PromotionPicker from './PromotionPicker'
import { StockfishClient } from '../lib/stockfish'
import {
  explainCoachMove,
  explainRecommendedMove,
  pieceNames,
  type CoachMoveExplanation,
} from '../lib/coach'
import {
  DIFFICULTIES,
  gameFromPgn,
  gameStatus,
  isPromotionMove,
  legalDestinations,
  playSanMove,
  playUciMove,
  type PlayColor,
  type PromotionPiece,
} from '../lib/play'
import type { Move } from 'chess.js'
import type { Square } from 'chess.js'
import type { CSSProperties } from 'react'

function PlayableBoard({
  fen,
  orientation,
  selected,
  destinations,
  lastMove,
  disabled,
  onSquareClick,
}: {
  fen: string
  orientation: PlayColor
  selected: string | undefined
  destinations: string[]
  lastMove: Move | undefined
  disabled: boolean
  onSquareClick: (square: string) => void
}) {
  const game = useMemo(() => gameFromPgn(''), [])
  game.load(fen)
  const board = game.board()
  const files = orientation === 'white'
    ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
  const ranks = orientation === 'white'
    ? ['8', '7', '6', '5', '4', '3', '2', '1']
    : ['1', '2', '3', '4', '5', '6', '7', '8']
  const [animationDone, setAnimationDone] = useState(false)

  useEffect(() => {
    setAnimationDone(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  }, [lastMove?.lan])

  function squarePosition(square?: string): { left: string; top: string } | undefined {
    if (!square) return undefined
    const file = files.indexOf(square[0])
    const rank = ranks.indexOf(square[1])
    return { left: `${file * 12.5}%`, top: `${rank * 12.5}%` }
  }

  const animationFrom = squarePosition(lastMove?.from)
  const animationTo = squarePosition(lastMove?.to)
  const AnimatedPiece = lastMove
    ? defaultPieces[`${lastMove.color}${lastMove.piece.toUpperCase()}`]
    : undefined

  return (
    <div className={`play-board ${disabled ? 'play-board--disabled' : ''}`}>
      {ranks.map((rank, visualRow) =>
        files.map((file, visualColumn) => {
          const row = orientation === 'white' ? visualRow : 7 - visualRow
          const column = orientation === 'white' ? visualColumn : 7 - visualColumn
          const piece = board[row][column]
          const square = `${file}${rank}`
          const isLight = (visualRow + visualColumn) % 2 === 0
          const isLast = lastMove && [lastMove.from, lastMove.to].includes(square as Square)
          const isAnimatedDestination =
            lastMove?.to === square && !animationDone
          const isLegal = destinations.includes(square)
          return (
            <button
              type="button"
              key={square}
              className={[
                'play-square',
                isLight ? 'play-square--light' : 'play-square--dark',
                selected === square ? 'play-square--selected' : '',
                isLast ? 'play-square--last' : '',
                isLegal ? 'play-square--legal' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => onSquareClick(square)}
              disabled={disabled}
              aria-label={`${square}${piece ? `, ${piece.color === 'w' ? 'pieza blanca' : 'pieza negra'}` : ''}${isLegal ? ', destino legal' : ''}`}
            >
              {visualColumn === 0 && <span className="rank-label">{rank}</span>}
              {visualRow === 7 && <span className="file-label">{file}</span>}
              {piece && !isAnimatedDestination && (() => {
                const Piece = defaultPieces[`${piece.color}${piece.type.toUpperCase()}`]
                return Piece ? <span className="piece-svg">{Piece({ svgStyle: { display: 'block' } })}</span> : null
              })()}
              {isLegal && <span className={piece ? 'capture-ring' : 'move-dot'} />}
            </button>
          )
        }),
      )}
      {lastMove && AnimatedPiece && animationFrom && animationTo && !animationDone && (
        <span
          className="moving-piece"
          key={lastMove.lan}
          style={{
            '--from-left': animationFrom.left,
            '--from-top': animationFrom.top,
            '--to-left': animationTo.left,
            '--to-top': animationTo.top,
          } as CSSProperties}
          onAnimationEnd={() => setAnimationDone(true)}
        >
          {AnimatedPiece({ svgStyle: { display: 'block' } })}
        </span>
      )}
    </div>
  )
}

export default function PlayBoard() {
  const [pgn, setPgn] = useState('')
  const [color, setColor] = useState<PlayColor>('white')
  const [difficultyId, setDifficultyId] = useState(DIFFICULTIES[1].id)
  const [selected, setSelected] = useState<string>()
  const [destinations, setDestinations] = useState<string[]>([])
  const [promotionTarget, setPromotionTarget] = useState<string>()
  const [thinking, setThinking] = useState(false)
  const [resigned, setResigned] = useState(false)
  const [error, setError] = useState('')
  const [coachMove, setCoachMove] = useState<CoachMoveExplanation>()
  const [recommendation, setRecommendation] = useState<CoachMoveExplanation>()
  const [hintLevel, setHintLevel] = useState(0)
  const [coachThinking, setCoachThinking] = useState(false)
  const [coachError, setCoachError] = useState('')
  const engineRef = useRef(new StockfishClient())
  const requestRef = useRef(0)
  const game = useMemo(() => gameFromPgn(pgn), [pgn])
  const difficulty = DIFFICULTIES.find((item) => item.id === difficultyId) ?? DIFFICULTIES[1]
  const userTurn = game.turn() === (color === 'white' ? 'w' : 'b')
  const history = game.history({ verbose: true })
  const lastMove = history.at(-1)
  const ended = resigned || game.isGameOver()
  const hintFrom = recommendation?.uci.slice(0, 2)
  const hintPiece = hintFrom ? game.get(hintFrom as Square) : undefined

  useEffect(() => () => engineRef.current.terminate(), [])
  useEffect(() => setHintLevel(0), [pgn])

  useEffect(() => {
    if (ended || userTurn || thinking) return
    const request = ++requestRef.current
    setThinking(true)
    setError('')
    engineRef.current.evaluate(game.fen(), difficulty.depth)
      .then((evaluation) => {
        if (request !== requestRef.current || ended) return
        const next = gameFromPgn(pgn)
        const move = playUciMove(next, evaluation.bestMove)
        if (!move) throw new Error('Stockfish devolvió una jugada que no se pudo interpretar.')
        setCoachMove(explainCoachMove(game.fen(), evaluation))
        setRecommendation(undefined)
        setCoachError('')
        setPgn(next.pgn())
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return
        setError(caught instanceof Error ? caught.message : 'Stockfish no pudo calcular su jugada.')
      })
      .finally(() => {
        if (request === requestRef.current) setThinking(false)
      })
  }, [difficulty.depth, ended, game.fen, pgn, thinking, userTurn])

  useEffect(() => {
    if (!userTurn || ended || !lastMove || lastMove.color === (color === 'white' ? 'w' : 'b')) {
      return
    }
    const controller = new AbortController()
    setCoachThinking(true)
    setCoachError('')
    setRecommendation(undefined)
    engineRef.current.evaluate(
      game.fen(),
      Math.min(8, Math.max(5, difficulty.depth)),
      controller.signal,
    )
      .then((evaluation) => {
        if (!controller.signal.aborted) {
          setRecommendation(explainRecommendedMove(game.fen(), evaluation))
        }
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return
        setCoachError(
          caught instanceof Error
            ? caught.message
            : 'El entrenador no pudo evaluar esta posición.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setCoachThinking(false)
      })
    return () => controller.abort()
  }, [color, difficulty.depth, ended, lastMove?.lan, pgn, userTurn])

  function reset(nextColor = color) {
    requestRef.current += 1
    engineRef.current.terminate()
    setPgn('')
    setColor(nextColor)
    setPromotionTarget(undefined)
    setSelected(undefined)
    setDestinations([])
    setResigned(false)
    setError('')
    setCoachMove(undefined)
    setRecommendation(undefined)
    setCoachThinking(false)
    setCoachError('')
    setThinking(false)
  }

  function commitMove(from: string, to: string, promotion?: PromotionPiece): boolean {
    const next = gameFromPgn(pgn)
    if (!playSanMove(next, from, to, promotion)) return false
    setCoachMove(undefined)
    setRecommendation(undefined)
    setPgn(next.pgn())
    setSelected(undefined)
    setDestinations([])
    setPromotionTarget(undefined)
    return true
  }

  function selectSquare(square: string) {
    if (!userTurn || thinking || ended) return
    setPromotionTarget(undefined)
    if (selected === square) {
      setSelected(undefined)
      setDestinations([])
      return
    }
    if (selected) {
      if (isPromotionMove(game, selected, square)) {
        setPromotionTarget(square)
        return
      }
      if (commitMove(selected, square)) return
    }
    const ownPiece = game.get(square as Square)?.color === (color === 'white' ? 'w' : 'b')
    if (ownPiece) {
      setSelected(square)
      setDestinations(legalDestinations(game, square))
    } else {
      setSelected(undefined)
      setDestinations([])
    }
  }

  function undo() {
    if (thinking || pgn.length === 0) return
    const next = gameFromPgn(pgn)
    next.undo()
    if (next.turn() !== (color === 'white' ? 'w' : 'b') && next.history().length > 0) {
      next.undo()
    }
    setPgn(next.pgn())
    setPromotionTarget(undefined)
    setResigned(false)
    setSelected(undefined)
    setDestinations([])
    setCoachMove(undefined)
    setRecommendation(undefined)
    setCoachError('')
  }

  function downloadPgn() {
    const exportGame = gameFromPgn(pgn)
    exportGame.header(
      'Event', 'My Chess Academy · Partida local',
      'Site', 'Navegador',
      'White', color === 'white' ? 'Jugador' : 'Stockfish',
      'Black', color === 'black' ? 'Jugador' : 'Stockfish',
    )
    const blob = new Blob([exportGame.pgn()], { type: 'application/x-chess-pgn' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'my-chess-academy.pgn'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const moveRows = Array.from(
    { length: Math.ceil(history.length / 2) },
    (_, index) => ({
      number: index + 1,
      white: history[index * 2],
      black: history[index * 2 + 1],
    }),
  )

  return (
    <section className="play-section">
      <div className="play-intro">
        <div>
          <span className="eyebrow">SALÓN DE JUEGO</span>
          <h1>Entrena contra<br /><em>Stockfish, aquí mismo.</em></h1>
          <p>Elige nivel y color. Sin reloj, sin cuentas y sin enviar la partida a ningún servidor.</p>
        </div>
        <div className="play-options">
          <div>
            <span>Tu color</span>
            <div className="segmented-control">
              <button type="button" className={color === 'white' ? 'active' : ''} onClick={() => reset('white')}><i className="side-dot side-dot--white" /> Blancas</button>
              <button type="button" className={color === 'black' ? 'active' : ''} onClick={() => reset('black')}><i className="side-dot side-dot--black" /> Negras</button>
            </div>
          </div>
          <div>
            <label htmlFor="difficulty">Dificultad</label>
            <select id="difficulty" value={difficultyId} onChange={(event) => {
              setDifficultyId(event.target.value as typeof difficultyId)
              reset()
            }}>
              {DIFFICULTIES.map((item) => (
                <option key={item.id} value={item.id}>{item.label} — {item.description}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="play-layout">
        <div className="play-main-board">
          <div className="player-strip">
            <span className="player-avatar">S19</span>
            <div><strong>Stockfish 19 Lite</strong><span>{difficulty.label} · sin reloj</span></div>
            {thinking && <i className="thinking-indicator">Pensando…</i>}
          </div>
          <PlayableBoard
            fen={game.fen()}
            orientation={color}
            selected={selected}
            destinations={destinations}
            lastMove={lastMove}
            disabled={!userTurn || thinking || ended}
            onSquareClick={selectSquare}
          />
          {selected && promotionTarget && !ended && (
            <PromotionPicker
              color={color}
              onChoose={(piece) => commitMove(selected, promotionTarget, piece)}
              onCancel={() => setPromotionTarget(undefined)}
            />
          )}
          <div className="player-strip player-strip--you">
            <span className="player-avatar player-avatar--you">Tú</span>
            <div><strong>Tú</strong><span>{color === 'white' ? 'Blancas' : 'Negras'}</span></div>
            <span className={`turn-badge ${userTurn && !ended ? 'active' : ''}`}>
              {userTurn && !ended ? 'Tu turno' : ended ? 'Finalizada' : 'Esperando'}
            </span>
          </div>
        </div>

        <aside className="game-sidebar">
          <div className={`game-state ${ended ? 'game-state--ended' : ''}`}>
            <span>ESTADO DE LA PARTIDA</span>
            <strong>{gameStatus(game, resigned, color)}</strong>
            <p>Selecciona una pieza y pulsa una de las casillas con punto.</p>
          </div>
          <div className="coach-panel">
            <div className="coach-panel__heading">
              <span className="coach-avatar"><LogoMark /></span>
              <div><span>TU ENTRENADOR</span><strong>Stockfish, explicado</strong></div>
              {coachThinking && <i className="thinking-indicator">Calculando…</i>}
            </div>
            {!coachMove ? (
              <p className="coach-empty">
                Después de la jugada de Stockfish te explicaré su objetivo y podrás pedir una pista para responder.
              </p>
            ) : (
              <>
                <div className="coach-section">
                  <span>POR QUÉ {coachMove.san}</span>
                  <p>{coachMove.reason}</p>
                  {hintLevel >= 2 && coachMove.line && <small>Idea: {coachMove.line}</small>}
                </div>
                <div className="coach-section coach-section--recommendation">
                  <span>TU SIGUIENTE JUGADA</span>
                  {recommendation && hintLevel < 2 ? (
                    <>
                      <p>
                        {hintLevel === 0
                          ? 'Piensa primero tu jugada. Si te atascas, pide una pista.'
                          : `Pista: fíjate en tu ${hintPiece ? pieceNames[hintPiece.type] : 'pieza'} de ${hintFrom}.`}
                      </p>
                      <button
                        type="button"
                        className="coach-hint-button"
                        onClick={() => setHintLevel((level) => level + 1)}
                      >
                        {hintLevel === 0 ? 'Dame una pista' : 'Mostrar la jugada'}
                      </button>
                    </>
                  ) : recommendation ? (
                    <>
                      <strong>{recommendation.san}</strong>
                      <p>{recommendation.reason}</p>
                      {recommendation.line && <small>Variante: {recommendation.line}</small>}
                    </>
                  ) : coachThinking ? (
                    <p>Estoy buscando una continuación que tenga un objetivo claro…</p>
                  ) : ended ? (
                    <p>La partida ha terminado. Reinicia para practicar otra posición.</p>
                  ) : (
                    <p>Haz tu jugada cuando estés preparado; el análisis vuelve a actualizarse después.</p>
                  )}
                </div>
              </>
            )}
            {coachError && <p className="message message--error" role="alert">{coachError}</p>}
          </div>
          {lastMove && (
            <div className="last-move-callout" key={lastMove.lan}>
              <span>ÚLTIMA JUGADA</span>
              <strong>{lastMove.san}</strong>
              <p>{lastMove.color === 'w' ? 'Blancas' : 'Negras'} movió de <b>{lastMove.from}</b> a <b>{lastMove.to}</b>.</p>
            </div>
          )}
          {error && <p className="message message--error" role="alert">{error}</p>}
          <div className="play-moves">
            <div className="play-moves__heading"><strong>Jugada a jugada</strong><span>{history.length} movimientos</span></div>
            {moveRows.length === 0 ? (
              <p className="empty-moves">La partida comenzará con tu primer movimiento.</p>
            ) : (
              moveRows.map((row) => (
                <div className={`play-move-row ${row.white === lastMove || row.black === lastMove ? 'play-move-row--latest' : ''}`} key={row.number}>
                  <span>{row.number}.</span>
                  <strong>{row.white?.san ?? ''}</strong>
                  <strong>{row.black?.san ?? ''}</strong>
                </div>
              ))
            )}
          </div>
          <div className="play-actions">
            <button type="button" onClick={() => reset()}>Nueva partida</button>
            <button type="button" onClick={undo} disabled={thinking || history.length === 0}>Deshacer</button>
            <button type="button" onClick={() => setResigned(true)} disabled={ended}>Rendirse</button>
            <button type="button" onClick={downloadPgn} disabled={history.length === 0}>Descargar PGN</button>
          </div>
          <div className="play-tip">
            <span>CONSEJO</span>
            <p>Juega sin consultar otro motor. Al terminar, descarga el PGN y súbelo a tu cuenta de Chess.com para incluirlo en el análisis de progreso futuro.</p>
          </div>
        </aside>
      </div>
    </section>
  )
}
