import { Chess } from 'chess.js'
import type { Move, Square } from 'chess.js'
import { aPiece, ofPiece, thePiece } from './pieces'
import type { PositionEvaluation } from './stockfish'

export interface CoachMoveExplanation {
  uci: string
  san: string
  reason: string
  line: string
}

export const pieceNames: Record<string, string> = {
  p: 'peón',
  n: 'caballo',
  b: 'alfil',
  r: 'torre',
  q: 'dama',
  k: 'rey',
}

const lineDirections: Array<[number, number, string[]]> = [
  [1, 1, ['b', 'q']],
  [1, -1, ['b', 'q']],
  [-1, 1, ['b', 'q']],
  [-1, -1, ['b', 'q']],
  [1, 0, ['r', 'q']],
  [-1, 0, ['r', 'q']],
  [0, 1, ['r', 'q']],
  [0, -1, ['r', 'q']],
]

function uciMove(chess: Chess, uci: string): Move | undefined {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return undefined
  try {
    return chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    })
  } catch {
    return undefined
  }
}

function squareAt(file: number, rank: number): Square | undefined {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return undefined
  return `${String.fromCharCode(97 + file)}${rank + 1}` as Square
}

function openedLineReason(chess: Chess, move: Move): string | undefined {
  const fromFile = move.from.charCodeAt(0) - 97
  const fromRank = Number(move.from[1]) - 1

  for (const [fileStep, rankStep, pieceTypes] of lineDirections) {
    for (let distance = 1; distance < 8; distance += 1) {
      const square = squareAt(
        fromFile + fileStep * distance,
        fromRank + rankStep * distance,
      )
      if (!square) break
      const piece = chess.get(square)
      if (!piece) continue
      if (piece.color !== move.color || !pieceTypes.includes(piece.type)) break

      const revealedSquare = squareAt(fromFile - fileStep, fromRank - rankStep)
      if (revealedSquare && !chess.get(revealedSquare)) {
        return `La casilla ${move.from} queda libre y abre una línea para ${thePiece(pieceNames[piece.type])} de ${square}.`
      }
      break
    }
  }

  return undefined
}

function moveReason(chess: Chess, move: Move): string {
  if (move.san.includes('#')) {
    return 'Da jaque mate y termina la partida de forma forzada.'
  }
  if (move.san.includes('+')) {
    return 'Da jaque, gana un tiempo y obliga a responder antes de continuar con cualquier otro plan.'
  }
  if (move.captured) {
    const target = pieceNames[move.captured]
    return `Captura ${aPiece(target)} en ${move.to}; la línea del motor considera favorable ese cambio de material.`
  }
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    return 'Pone al rey a salvo y conecta las torres, completando una tarea prioritaria de la apertura.'
  }
  if (move.promotion) {
    return `Corona el peón en ${move.to} y obtiene una pieza de más fuerza.`
  }

  const openedLine = openedLineReason(chess, move)
  if (openedLine) return openedLine

  if (
    (move.piece === 'n' || move.piece === 'b') &&
    ((move.color === 'w' && move.from[1] === '1') ||
      (move.color === 'b' && move.from[1] === '8'))
  ) {
    return `Desarrolla ${thePiece(pieceNames[move.piece])} desde su casilla inicial y aumenta su participación en el centro.`
  }
  if (['d4', 'e4', 'd5', 'e5'].includes(move.to)) {
    return `Lleva ${thePiece(pieceNames[move.piece])} al centro, desde donde controla más casillas y limita las opciones del rival.`
  }
  if (move.piece === 'p') {
    return `Avanza el peón para disputar espacio, fijar una casilla útil y preparar una mejor actividad de las piezas.`
  }
  return `Mejora la posición ${ofPiece(pieceNames[move.piece])} y responde mejor que las alternativas al plan más urgente.`
}

export function lineToSan(fen: string, line: string, limit = 4): string {
  const chess = new Chess(fen)
  const moves: string[] = []
  for (const uci of line.trim().split(/\s+/).slice(0, limit)) {
    const move = uciMove(chess, uci)
    if (!move) break
    moves.push(move.san)
  }
  return moves.join(' ')
}

export function explainCoachMove(
  fenBefore: string,
  evaluation: PositionEvaluation,
): CoachMoveExplanation | undefined {
  const chess = new Chess(fenBefore)
  const move = uciMove(chess, evaluation.bestMove)
  if (!move) return undefined

  return {
    uci: evaluation.bestMove,
    san: move.san,
    reason: moveReason(chess, move),
    line: lineToSan(fenBefore, evaluation.pv),
  }
}

export function explainRecommendedMove(
  fen: string,
  evaluation: PositionEvaluation,
): CoachMoveExplanation | undefined {
  const recommendation = explainCoachMove(fen, evaluation)
  if (!recommendation) return undefined
  return {
    ...recommendation,
    reason: `${recommendation.reason} Es la continuación que mejor conserva la iniciativa según la línea que calculó Stockfish.`,
  }
}
