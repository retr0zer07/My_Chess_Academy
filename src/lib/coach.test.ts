import { describe, expect, it } from 'vitest'
import type { PositionEvaluation } from './stockfish'
import { explainCoachMove, explainRecommendedMove, lineToSan } from './coach'

function evaluation(bestMove: string, pv = bestMove): PositionEvaluation {
  return {
    score: 20,
    scoreType: 'cp',
    mate: null,
    bestMove,
    depth: 8,
    pv,
    multipv: 1,
    alternatives: [],
  }
}

describe('live coach explanations', () => {
  it('converts engine lines to readable SAN', () => {
    expect(lineToSan('8/8/8/8/8/8/8/K6k w - - 0 1', 'a1a2 h1g1'))
      .toBe('Ka2 Kg1')
  })

  it('recognizes a pawn move that opens a bishop line', () => {
    const explanation = explainCoachMove(
      '4k3/8/8/8/8/8/3P4/2B1K3 w - - 0 1',
      evaluation('d2d4'),
    )
    expect(explanation?.reason).toContain('abre una línea')
    expect(explanation?.reason).toContain('alfil de c1')
  })

  it('explains checking moves before generic improvements', () => {
    const explanation = explainRecommendedMove(
      '4k3/8/8/8/8/8/4R3/4K3 w - - 0 1',
      evaluation('e2e7'),
    )
    expect(explanation?.reason).toContain('jaque')
    expect(explanation?.reason).toContain('Stockfish')
  })
})
