import { beforeEach, describe, expect, it } from 'vitest'
import { buildProgressReport, type AnalysisSnapshot } from './progress'

function snapshot(
  date: number,
  accuracy: number,
  loss: number,
  mistakes: number,
): AnalysisSnapshot {
  return {
    id: `hikaru:${date}`,
    username: 'Hikaru',
    analyzedAt: date,
    gameIds: ['one'],
    games: 10,
    accuracy,
    averageLoss: loss,
    inaccuracies: 2,
    mistakes,
    blunders: 1,
    moves: 300,
    wins: 6,
    draws: 1,
    losses: 3,
    exercisesAttempted: 5,
    exercisesCorrect: 3,
    planTasksCompleted: 2,
  }
}

describe('progress reports', () => {
  beforeEach(() => localStorage.clear())

  it('compares the latest session with the previous one', () => {
    const report = buildProgressReport([
      snapshot(2_000, 90, 30, 8),
      snapshot(1_000, 86, 42, 12),
    ], 'hikaru')
    expect(report?.latest.accuracy).toBe(90)
    expect(report?.delta).toMatchObject({
      accuracy: 4,
      averageLoss: -12,
      errors: -4,
    })
  })

  it('filters snapshots by username', () => {
    const report = buildProgressReport([
      snapshot(1_000, 80, 50, 10),
      { ...snapshot(2_000, 95, 10, 1), username: 'Other' },
    ], 'hikaru')
    expect(report?.snapshots).toHaveLength(1)
    expect(report?.latest.accuracy).toBe(80)
  })
})
