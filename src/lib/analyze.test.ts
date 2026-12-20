import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { assessMove, verdictForLoss } from './analyze'

describe('move assessment', () => {
  it.each([
    [0, 'excellent'],
    [20, 'excellent'],
    [60, 'inaccuracy'],
    [140, 'mistake'],
    [400, 'blunder'],
  ] as const)('classifies a loss of %i centipawns as %s', (loss, verdict) => {
    expect(verdictForLoss(loss)).toBe(verdict)
  })

  it('measures loss from the mover perspective', () => {
    const chess = new Chess()
    const move = chess.move({ from: 'e2', to: 'e4' })

    const assessment = assessMove({
      index: 0,
      move: chess.history({ verbose: true })[0] ?? move,
      best: { score: 35, scoreType: 'cp', mate: null, bestMove: 'e2e4', depth: 9, pv: 'e2e4', multipv: 1, alternatives: [{ move: 'e2e4', score: 35, scoreType: 'cp', mate: null, depth: 9, pv: 'e2e4', multipv: 1 }] },
      after: { score: 5, scoreType: 'cp', mate: null, bestMove: 'c7c5', depth: 9, pv: 'c7c5', multipv: 1, alternatives: [] },
      played: { score: -5, scoreType: 'cp', mate: null, bestMove: 'e2e4', depth: 12, pv: 'e2e4 e7e5', multipv: 1, alternatives: [] },
    })

    expect(assessment.color).toBe('white')
    expect(assessment.evaluationAfter).toBe(-5)
    expect(assessment.centipawnLoss).toBe(40)
    expect(assessment.verdict).toBe('good')
    expect(assessment.expectedBefore).toBeGreaterThan(assessment.expectedAfter)
    expect(assessment.qualityDrop).toBeCloseTo(0.055, 2)
    expect(assessment.fenBefore).toBe(move.before)
    expect(assessment.fenAfter).toBe(move.after)
    expect(assessment.principalVariation).toBe('e2e4')
    expect(assessment.confidence).toBe('high')
    expect(assessment.alternatives[0].move).toBe('e2e4')
  })

  it('adds the played move as a fourth alternative when MultiPV omitted it', () => {
    const chess = new Chess()
    chess.move({ from: 'd2', to: 'd4' })
    const move = chess.history({ verbose: true })[0]
    const assessment = assessMove({
      index: 0,
      move,
      best: { score: 30, scoreType: 'cp', mate: null, bestMove: 'e2e4', depth: 12, pv: 'e2e4', multipv: 1, alternatives: [{ move: 'e2e4', score: 30, scoreType: 'cp', mate: null, depth: 12, pv: 'e2e4', multipv: 1 }] },
      after: { score: 0, scoreType: 'cp', mate: null, bestMove: 'g8f6', depth: 12, pv: 'g8f6', multipv: 1, alternatives: [] },
      played: { score: 12, scoreType: 'cp', mate: null, bestMove: 'd2d4', depth: 10, pv: 'd2d4 d7d5', multipv: 1, alternatives: [] },
    })
    expect(assessment.alternatives.find((line) => line.move === 'd2d4')?.rank).toBe(4)
    expect(assessment.confidence).toBe('medium')
  })

  it('does not punish a small engine difference in a won position', () => {
    expect(verdictForLoss(100, 800, 700)).toBe('excellent')
  })
})
