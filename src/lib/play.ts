import { Chess } from 'chess.js'
import type { Move, Square } from 'chess.js'

export type PlayColor = 'white' | 'black'
export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

export interface Difficulty {
  id: 'casual' | 'club' | 'advanced'
  label: string
  description: string
  depth: number
}

export const DIFFICULTIES: Difficulty[] = [
  { id: 'casual', label: 'Casual', description: 'Profundidad 3 · ideal para practicar', depth: 3 },
  { id: 'club', label: 'Club', description: 'Profundidad 6 · rival equilibrado', depth: 6 },
  { id: 'advanced', label: 'Retador', description: 'Profundidad 10 · exige cálculo', depth: 10 },
]

export function createGame(): Chess {
  return new Chess()
}

export function gameFromPgn(pgn: string): Chess {
  const game = new Chess()
  if (pgn) game.loadPgn(pgn)
  return game
}

export function legalDestinations(game: Chess, square: string): string[] {
  return game
    .moves({ square: square as Square, verbose: true })
    .map((move) => move.to)
}

export function isPromotionMove(game: Chess, from: string, to: string): boolean {
  return game
    .moves({ square: from as Square, verbose: true })
    .some((move) => move.to === to && Boolean(move.promotion))
}

export function playSanMove(
  game: Chess,
  from: string,
  to: string,
  promotion: PromotionPiece = 'q',
): Move | undefined {
  try {
    return game.move({ from, to, promotion })
  } catch {
    return undefined
  }
}

export function playUciMove(game: Chess, uci: string): Move | undefined {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return undefined
  try {
    return game.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] ?? 'q',
    })
  } catch {
    return undefined
  }
}

export function gameStatus(game: Chess, resigned: boolean, userColor: PlayColor): string {
  if (resigned) return 'Te rendiste. Puedes crear una nueva partida o deshacer la rendición.'
  if (game.isCheckmate()) {
    const winner = game.turn() === 'w' ? 'negras' : 'blancas'
    return `Jaque mate. Ganan las ${winner}.`
  }
  if (game.isStalemate()) return 'Tablas por ahogado.'
  if (game.isThreefoldRepetition()) return 'Tablas por triple repetición.'
  if (game.isInsufficientMaterial()) return 'Tablas por material insuficiente.'
  if (game.isDraw()) return 'Tablas.'
  if (game.isCheck()) return 'Jaque. Calcula la defensa obligatoria.'
  const turnLabel = game.turn() === (userColor === 'white' ? 'w' : 'b')
    ? 'Tu turno'
    : 'Stockfish está calculando'
  return turnLabel
}
