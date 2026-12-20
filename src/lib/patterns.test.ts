import { describe, expect, it } from 'vitest'
import type { GameAnalysis, MoveAssessment } from '../types'
import { buildInsightsReport } from './patterns'

function move(
  ply: number,
  verdict: MoveAssessment['verdict'],
  loss: number,
  bestMove = 'e2e4',
): MoveAssessment {
  return {
    ply,
    moveNumber: Math.floor((ply - 1) / 2) + 1,
    color: ply % 2 === 1 ? 'white' : 'black',
    san: 'a4',
    uci: 'a2a4',
    bestMove,
    principalVariation: `${bestMove} e7e5`,
    responseLine: 'e7e5',
    fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fenAfter: 'rnbqkbnr/pppppppp/8/8/P7/8/1PPPPPPP/RNBQKBNR b KQkq - 0 1',
    evaluationBefore: loss,
    evaluationAfter: 0,
    expectedBefore: 0.5,
    expectedAfter: 0.4,
    qualityDrop: 0.1,
    mateBefore: null,
    mateAfter: null,
    centipawnLoss: loss,
    verdict,
    playedEvaluation: 0,
    alternatives: [],
    confidence: 'medium',
  }
}

function game(id: string, moves: MoveAssessment[]): GameAnalysis {
  return {
    id,
    pgn: '1. a4 e5',
    gameUrl: `https://chess.com/${id}`,
    endTime: 1,
    timeControl: '600',
    timeClass: 'rapid',
    rated: true,
    white: {
      username: 'Learner',
      rating: 1200,
      result: 'win',
      accuracy: 80,
      averageCentipawnLoss: 40,
      inaccuracies: 1,
      mistakes: 1,
      blunders: 0,
    },
    black: {
      username: `Opponent-${id}`,
      rating: 1200,
      result: 'resigned',
      accuracy: 70,
      averageCentipawnLoss: 60,
      inaccuracies: 0,
      mistakes: 0,
      blunders: 0,
    },
    moves,
    engine: 'Stockfish 19 Lite',
    depth: 9,
    analyzedAt: Date.now(),
  }
}

describe('buildInsightsReport', () => {
  it('aggregates recurring patterns and affected games', () => {
    const games = [
      game('one', [move(1, 'mistake', 150), move(2, 'excellent', 0)]),
      game('two', [move(1, 'mistake', 180), move(2, 'excellent', 0)]),
    ]
    const report = buildInsightsReport(games, 'learner')
    expect(report.gamesAnalyzed).toBe(2)
    expect(report.movesAnalyzed).toBe(2)
    expect(report.patterns[0].count).toBe(2)
    expect(report.patterns[0].affectedGames).toBe(2)
    expect(report.patterns[0].affectedPercent).toBe(100)
    expect(report.patterns[0].examples).toHaveLength(2)
  })

  it('reports phases and excludes the opponent moves', () => {
    const games = [
      game('one', [
        move(1, 'inaccuracy', 70),
        move(2, 'blunder', 500),
        move(3, 'excellent', 0),
      ]),
    ]
    const report = buildInsightsReport(games, 'learner')
    expect(report.movesAnalyzed).toBe(2)
    expect(report.phaseInsights[0].moves).toBe(2)
    expect(report.inaccuracies).toBe(1)
    expect(report.blunders).toBe(0)
  })
})
