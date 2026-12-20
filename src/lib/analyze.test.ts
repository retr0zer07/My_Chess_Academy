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
      best: { score: 35, scoreType: 'cp', mate: null, bestMove: 'e2e4', depth: 9, pv: 'e2e4' },
      after: { score: 5, scoreType: 'cp', mate: null, bestMove: 'c7c5', depth: 9, pv: 'c7c5' },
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
  })

  it('does not punish a small engine difference in a won position', () => {
    expect(verdictForLoss(100, 800, 700)).toBe('excellent')
  })
})
