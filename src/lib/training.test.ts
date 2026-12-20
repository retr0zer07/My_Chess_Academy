import { describe, expect, it } from 'vitest'
import type { MoveAssessment } from '../types'
import {
  updateTrainingRecord,
  validateTrainingMove,
  type TrainingExercise,
} from './training'

function move(): MoveAssessment {
  return {
    ply: 1,
    moveNumber: 1,
    color: 'white',
    san: 'a4',
    uci: 'a2a4',
    bestMove: 'e2e4',
    principalVariation: 'e2e4 e7e5',
    responseLine: 'e7e5',
    fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fenAfter: '',
    evaluationBefore: 20,
    evaluationAfter: -100,
    expectedBefore: .55,
    expectedAfter: .4,
    qualityDrop: .15,
    mateBefore: null,
    mateAfter: null,
    centipawnLoss: 120,
    verdict: 'mistake',
    alternatives: [
      { move: 'e2e4', san: 'e4', evaluation: 30, mate: null, pv: 'e2e4 e7e5', pvSan: 'e4 e5', rank: 1 },
      { move: 'd2d4', san: 'd4', evaluation: 18, mate: null, pv: 'd2d4 d7d5', pvSan: 'd4 d5', rank: 2 },
    ],
    playedEvaluation: -100,
    confidence: 'high',
  }
}

function exercise(): TrainingExercise {
  return {
    id: 'one:1',
    gameId: 'one',
    gameUrl: '',
    opponent: 'Rival',
    move: move(),
    category: 'position',
    prompt: 'Encuentra la mejor jugada.',
    hint: 'Activa una pieza.',
    solution: 'e2e4',
    alternatives: ['e2e4', 'd2d4'],
  }
}

describe('training exercises', () => {
  it('accepts the exact and another strong alternative', () => {
    expect(validateTrainingMove(exercise(), 'e2e4')).toMatchObject({ correct: true, exact: true })
    expect(validateTrainingMove(exercise(), 'd2d4')).toMatchObject({ correct: true, exact: false })
    expect(validateTrainingMove(exercise(), 'a2a4').correct).toBe(false)
  })

  it('uses exponential spacing for correct answers and short retry for errors', () => {
    const now = 1_000_000
    const first = updateTrainingRecord({}, 'one:1', true, now)
    expect(first['one:1'].nextReviewAt).toBeGreaterThan(now + 7 * 60 * 60 * 1000)
    const retry = updateTrainingRecord(first, 'one:1', false, now)
    expect(retry['one:1'].streak).toBe(0)
    expect(retry['one:1'].nextReviewAt).toBe(now + 60 * 60 * 1000)
  })
})
