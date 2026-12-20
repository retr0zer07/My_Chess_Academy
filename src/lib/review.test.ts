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
    responseLine: 'c7c5',
    fenBefore: fen,
    fenAfter: move.after,
    evaluationBefore: 20,
    evaluationAfter: -250,
    expectedBefore: 0.56,
    expectedAfter: 0.2,
    qualityDrop: 0.36,
    mateBefore: null,
    mateAfter: null,
    centipawnLoss: 270,
    verdict: 'blunder',
    playedEvaluation: -250,
    alternatives: [],
    confidence: 'high',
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
    expect(lesson.exercise.length).toBeGreaterThan(30)
  })

  it('names the piece left hanging by the reply', () => {
    const move = assessment(
      '4k3/4r3/8/8/8/8/4Q3/4K3 w - - 0 1',
      '',
      'e1f1',
    )
    move.fenAfter = '4k3/4r3/8/8/8/8/4Q3/5K2 b - - 1 1'
    move.responseLine = 'e7e2'
    move.principalVariation = 'f1g1'
    const lesson = explainMove(move)
    expect(lesson.category).toBe('hanging-piece')
    expect(lesson.problem).toContain('dama')
  })

  it('explains an immediate forced mate', () => {
    const move = assessment(new Chess().fen(), '', 'f2f3')
    move.mateAfter = -1
    move.responseLine = 'e7e5 g2g4 d8h4'
    const lesson = explainMove(move)
    expect(lesson.category).toBe('mate')
    expect(lesson.title).toContain('mate en 1')
  })

  it('explains why a quiet king move wastes the turn', () => {
    const move = assessment(
      '4k3/8/8/8/8/8/8/K7 w - - 0 20',
      '',
      'a1b1',
    )
    move.bestMove = 'a1a2'
    move.principalVariation = 'a1a2 e8e7'
    move.responseLine = 'e8e7'
    move.centipawnLoss = 170
    move.verdict = 'mistake'
    const lesson = explainMove(move)
    expect(lesson.category).toBe('king-safety')
    expect(lesson.title).toContain('en vez de Ka2')
  })

  it('avoids calling a recapturable pawn a material gain', () => {
    const position = new Chess()
    for (const uci of ['e2e4', 'd7d5']) {
      position.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
      })
    }
    const move = assessment(position.fen(), '', 'c2c3')
    move.bestMove = 'e4d5'
    move.principalVariation = 'e4d5 d8d5'
    move.responseLine = 'd8d5'
    move.verdict = 'mistake'
    move.qualityDrop = 0.16
    const lesson = explainMove(move)
    expect(lesson.category).not.toBe('missed-capture')
  })
})
