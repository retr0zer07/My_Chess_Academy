import { buildInsightsReport } from './patterns'
import { getCompletedPlanTasks, getTrainingProgress } from './storage'
import type { GameAnalysis } from '../types'

export interface AnalysisSnapshot {
  id: string
  username: string
  analyzedAt: number
  gameIds: string[]
  games: number
  accuracy: number
  averageLoss: number
  inaccuracies: number
  mistakes: number
  blunders: number
  moves: number
  wins: number
  draws: number
  losses: number
  exercisesAttempted: number
  exercisesCorrect: number
  planTasksCompleted: number
}

export interface ProgressDelta {
  accuracy: number
  averageLoss: number
  errors: number
  winRate: number
}

export interface ProgressReport {
  snapshots: AnalysisSnapshot[]
  latest: AnalysisSnapshot
  previous?: AnalysisSnapshot
  delta: ProgressDelta
}

function isDraw(result: string): boolean {
  return ['agreed', 'repetition', 'stalemate', 'insufficient', '50move'].includes(result)
}

export function createSnapshot(
  username: string,
  games: GameAnalysis[],
  analyzedAt = Date.now(),
): AnalysisSnapshot {
  const report = buildInsightsReport(games, username)
  const summaries = games.map((game) =>
    game.white.username.toLocaleLowerCase() === username.toLocaleLowerCase()
      ? game.white
      : game.black,
  )
  const training = Object.values(getTrainingProgress())
  const completedTasks = getCompletedPlanTasks(username)
  return {
    id: `${username.toLocaleLowerCase()}:${games.map((game) => game.id).sort().join('-')}`,
    username,
    analyzedAt,
    gameIds: games.map((game) => game.id),
    games: report.gamesAnalyzed,
    accuracy: report.averageAccuracy,
    averageLoss: report.averageLoss,
    inaccuracies: report.inaccuracies,
    mistakes: report.mistakes,
    blunders: report.blunders,
    moves: report.movesAnalyzed,
    wins: summaries.filter((summary) => summary.result === 'win').length,
    draws: summaries.filter((summary) => isDraw(summary.result)).length,
    losses: summaries.length - summaries.filter(
      (summary) => ['win', 'unfinished'].includes(summary.result) || isDraw(summary.result),
    ).length,
    exercisesAttempted: training.reduce((sum, record) => sum + record.attempts, 0),
    exercisesCorrect: training.reduce((sum, record) => sum + record.correct, 0),
    planTasksCompleted: completedTasks.length,
  }
}

export function buildProgressReport(
  snapshots: AnalysisSnapshot[],
  username: string,
): ProgressReport | undefined {
  const relevant = snapshots
    .filter((snapshot) =>
      snapshot.username.toLocaleLowerCase() === username.toLocaleLowerCase(),
    )
    .sort((left, right) => left.analyzedAt - right.analyzedAt)
  if (relevant.length === 0) return undefined
  const latest = relevant.at(-1)!
  const previous = relevant.at(-2)
  const previousErrors = previous
    ? previous.mistakes + previous.blunders
    : latest.mistakes + latest.blunders
  const latestErrors = latest.mistakes + latest.blunders
  const previousWinRate = previous?.games ? (previous.wins / previous.games) * 100 : 0
  const latestWinRate = latest.games ? (latest.wins / latest.games) * 100 : 0
  return {
    snapshots: relevant,
    latest,
    previous,
    delta: previous
      ? {
          accuracy: latest.accuracy - previous.accuracy,
          averageLoss: latest.averageLoss - previous.averageLoss,
          errors: latestErrors - previousErrors,
          winRate: latestWinRate - previousWinRate,
        }
      : { accuracy: 0, averageLoss: 0, errors: 0, winRate: 0 },
  }
}
