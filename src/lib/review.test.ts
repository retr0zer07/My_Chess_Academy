import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { MoveAssessment } from '../types'
import { explainMove, gamePhase, uciToSan } from './review'

function assessment(fen: string, san: string, uci: string): MoveAssessment {
  const chess = new Chess(fen)
  const move = chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci[4],
  })
  return {
    ply: 1,
    moveNumber: 1,
    color: 'white',
    san: san || move.san,
    uci,
    bestMove: 'e2e4',
    principalVariation: 'e2e4 e7e5',
    fenBefore: fen,
    fenAfter: move.after,
    evaluationBefore: 20,
    evaluationAfter: -250,
    centipawnLoss: 270,
    verdict: 'blunder',
  }
}

describe('move review', () => {
  it('converts UCI recommendations to readable SAN', () => {
    expect(uciToSan(new Chess().fen(), 'e2e4')).toBe('e4')
  })

  it('identifies opening and endgame phases', () => {
    const opening = assessment(new Chess().fen(), '', 'e2e4')
    const ending = assessment('8/8/8/8/8/2k5/4R3/4K3 w - - 0 40', '', 'e2d2')
    expect(gamePhase(opening)).toBe('opening')
    expect(gamePhase(ending)).toBe('endgame')
  })

  it('creates an actionable explanation for a grave error', () => {
    const move = assessment(new Chess().fen(), '', 'a2a4')
    const lesson = explainMove(move)
    expect(lesson.title).toContain('grave')
    expect(lesson.recommendation.length).toBeGreaterThan(30)
    expect(lesson.exercise).toContain('amenaza')
  })
})
