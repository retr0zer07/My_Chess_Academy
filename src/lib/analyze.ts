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
export const ANALYSIS_DEPTH = 12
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
  played: PositionEvaluation | undefined
}

export function expectedScore(score: number): number {
  if (Math.abs(score) >= 90_000) return score > 0 ? 1 : 0
  return 1 / (1 + Math.exp(-score / 180))
}

export function verdictForLoss(
  loss: number,
  evaluationBefore = 0,
  evaluationAfter = evaluationBefore - loss,
): MoveVerdict {
  if (loss <= 0) return 'excellent'
  const qualityDrop = Math.max(
    0,
    expectedScore(evaluationBefore) - expectedScore(evaluationAfter),
  )
  if (qualityDrop >= 0.22) return 'blunder'
  if (qualityDrop >= 0.14) return 'mistake'
  if (qualityDrop >= 0.07) return 'inaccuracy'
  if (loss <= 20 || qualityDrop <= 0.015) return 'excellent'
  return 'good'
}

export function assessMove({
  index,
  move,
  best,
  after,
  played,
}: AssessOptions): MoveAssessment {
  const evaluationBefore = best.score
  const evaluationAfter = played?.score ?? -after.score
  const centipawnLoss = Math.max(0, Math.min(100_000, evaluationBefore - evaluationAfter))
  const actualUci = `${move.from}${move.to}${move.promotion ?? ''}`
  const alternatives = best.alternatives.map((line) => {
    const position = new Chess(move.before)
    let san = line.move
    try {
      san = position.move({
        from: line.move.slice(0, 2),
        to: line.move.slice(2, 4),
        promotion: line.move[4],
      }).san
    } catch {
      // Keep UCI when a partial PV cannot be converted.
    }
    return {
      move: line.move,
      san,
      evaluation: line.score,
      mate: line.mate,
      pv: line.pv,
      pvSan: pvToSan(move.before, line.pv),
      rank: line.multipv,
    }
  })
  if (played && !alternatives.some((line) => line.move === actualUci)) {
    alternatives.push({
      move: actualUci,
      san: move.san,
      evaluation: played.score,
      mate: played.mate,
      pv: played.pv,
      pvSan: pvToSan(move.before, played.pv),
      rank: 4,
    })
  }
  const playedRank = alternatives.find((line) => line.move === actualUci)?.rank
  const confidence =
    played && played.depth >= ANALYSIS_DEPTH - 1
      ? 'high'
      : played
        ? 'medium'
        : playedRank
          ? 'medium'
          : 'low'
  const expectedBefore = expectedScore(evaluationBefore)
  const expectedAfter = expectedScore(evaluationAfter)
  const qualityDrop = Math.max(0, expectedBefore - expectedAfter)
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
    expectedBefore,
    expectedAfter,
    qualityDrop,
    playedEvaluation: evaluationAfter,
    mateBefore: best.mate,
    mateAfter: played?.mate ?? (after.mate === null ? null : -after.mate),
    centipawnLoss,
    verdict: verdictForLoss(centipawnLoss, evaluationBefore, evaluationAfter),
    alternatives,
    confidence,
  }
}

function pvToSan(fen: string, pv: string): string {
  const position = new Chess(fen)
  return pv.split(/\s+/).slice(0, 6).map((uci) => {
    try {
      return position.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      }).san
    } catch {
      return uci
    }
  }).join(' ')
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
    ? Math.max(0, Math.min(100, Math.round(
        100 * (playerMoves.reduce(
          (quality, move) =>
            quality + 1 - Math.min(move.qualityDrop * 3, 0.8),
          0,
        ) / playerMoves.length),
      )))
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
  if (game.id) return game.id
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
    const evaluation = await client.evaluate(
      positions[index],
      ANALYSIS_DEPTH,
      signal,
      { multipv: 3 },
    )
    evaluations.push(evaluation)
    onProgress?.({
      position: index + 1,
      total: positions.length,
      depth: evaluation.depth,
    })
  }

  const resolvedAssessments: MoveAssessment[] = []
  for (let index = 0; index < moves.length; index += 1) {
    if (signal?.aborted) throw new DOMException('Análisis cancelado.', 'AbortError')
    const move = moves[index]
    const actualUci = `${move.from}${move.to}${move.promotion ?? ''}`
    const inAlternatives = evaluations[index].alternatives.some(
      (line) => line.move === actualUci,
    )
    let played: PositionEvaluation | undefined
    if (inAlternatives) {
      const line = evaluations[index].alternatives.find(
        (candidate) => candidate.move === actualUci,
      )!
      played = {
        ...line,
        bestMove: actualUci,
        alternatives: [line],
      }
    } else {
      played = await client.evaluate(
        move.before,
        Math.max(9, ANALYSIS_DEPTH - 2),
        signal,
        { multipv: 1, searchMoves: [actualUci] },
      )
    }
    resolvedAssessments.push(assessMove({
      index,
      move,
      best: evaluations[index],
      after: evaluations[index + 1],
      played,
    }))
  }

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
      resolvedAssessments,
    ),
    black: summarizePlayer(
      game.black.username,
      game.black.rating,
      game.black.result,
      'black',
      resolvedAssessments,
    ),
    moves: resolvedAssessments,
    engine: ENGINE_NAME,
    depth: ANALYSIS_DEPTH,
    analyzedAt: Date.now(),
  }
}
