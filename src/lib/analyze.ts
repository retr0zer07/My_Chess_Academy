import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import type {
  ChessComGame,
  GameAnalysis,
  MoveAssessment,
  MoveVerdict,
  PlayerColor,
  PlayerSummary,
} from '../types'
import { StockfishClient, type PositionEvaluation } from './stockfish'

export const ENGINE_NAME = 'Stockfish 19 Lite'
export const ANALYSIS_DEPTH = 9
export const MAX_PLIES = 180

export interface GameProgress {
  position: number
  total: number
  depth: number
}

interface AssessOptions {
  index: number
  move: Move
  best: PositionEvaluation
  after: PositionEvaluation
}

export function verdictForLoss(loss: number): MoveVerdict {
  if (loss >= 300) return 'blunder'
  if (loss >= 120) return 'mistake'
  if (loss >= 60) return 'inaccuracy'
  if (loss <= 12) return 'excellent'
  return 'good'
}

export function assessMove({
  index,
  move,
  best,
  after,
}: AssessOptions): MoveAssessment {
  const evaluationBefore = best.score
  const evaluationAfter = -after.score
  const centipawnLoss = Math.max(0, Math.min(100_000, evaluationBefore - evaluationAfter))
  const color: PlayerColor = move.color === 'w' ? 'white' : 'black'

  return {
    ply: index + 1,
    moveNumber: Math.floor(index / 2) + 1,
    color,
    san: move.san,
    uci: `${move.from}${move.to}${move.promotion ?? ''}`,
    bestMove: best.bestMove,
    principalVariation: best.pv,
    responseLine: after.pv,
    fenBefore: move.before,
    fenAfter: move.after,
    evaluationBefore,
    evaluationAfter,
    mateBefore: best.mate,
    mateAfter: after.mate === null ? null : -after.mate,
    centipawnLoss,
    verdict: verdictForLoss(centipawnLoss),
  }
}

function summarizePlayer(
  username: string,
  rating: number,
  result: string,
  color: PlayerColor,
  moves: MoveAssessment[],
): PlayerSummary {
  const playerMoves = moves.filter((move) => move.color === color)
  const totalLoss = playerMoves.reduce(
    (total, move) => total + Math.min(move.centipawnLoss, 600),
    0,
  )
  const averageCentipawnLoss = playerMoves.length
    ? Math.round(totalLoss / playerMoves.length)
    : 0
  const accuracy = playerMoves.length
    ? Math.round(100 * Math.exp(-averageCentipawnLoss / 220))
    : 100

  return {
    username,
    rating,
    result,
    accuracy,
    averageCentipawnLoss,
    inaccuracies: playerMoves.filter((move) => move.verdict === 'inaccuracy').length,
    mistakes: playerMoves.filter((move) => move.verdict === 'mistake').length,
    blunders: playerMoves.filter((move) => move.verdict === 'blunder').length,
  }
}

function gameId(game: ChessComGame): string {
  const match = game.url.match(/(\d+)$/)
  return match?.[1] ?? `${game.end_time}-${game.white.username}-${game.black.username}`
}

export function analysisIdForGame(game: ChessComGame): string {
  return gameId(game)
}

export async function analyzeGame(
  game: ChessComGame,
  client: StockfishClient,
  onProgress?: (progress: GameProgress) => void,
  signal?: AbortSignal,
): Promise<GameAnalysis> {
  const parsed = new Chess()
  parsed.loadPgn(game.pgn)
  const history = parsed.history({ verbose: true })
  if (history.length === 0) {
    throw new Error('La partida no contiene movimientos analizables.')
  }

  const moves = history.slice(0, MAX_PLIES)
  const positions = [...moves.map((move) => move.before), moves[moves.length - 1].after]
  const evaluations: PositionEvaluation[] = []

  for (let index = 0; index < positions.length; index += 1) {
    if (signal?.aborted) throw new DOMException('Análisis cancelado.', 'AbortError')
    const evaluation = await client.evaluate(positions[index], ANALYSIS_DEPTH, signal)
    evaluations.push(evaluation)
    onProgress?.({
      position: index + 1,
      total: positions.length,
      depth: evaluation.depth,
    })
  }

  const assessments = moves.map((move, index) =>
    assessMove({
      index,
      move,
      best: evaluations[index],
      after: evaluations[index + 1],
    }),
  )

  return {
    id: gameId(game),
    pgn: game.pgn,
    gameUrl: game.url,
    endTime: game.end_time,
    timeControl: game.time_control,
    timeClass: game.time_class,
    rated: game.rated,
    white: summarizePlayer(
      game.white.username,
      game.white.rating,
      game.white.result,
      'white',
      assessments,
    ),
    black: summarizePlayer(
      game.black.username,
      game.black.rating,
      game.black.result,
      'black',
      assessments,
    ),
    moves: assessments,
    engine: ENGINE_NAME,
    depth: ANALYSIS_DEPTH,
    analyzedAt: Date.now(),
  }
}
