import { describe, expect, it } from 'vitest'
import { parseInfoLine } from './stockfish'

describe('parseInfoLine', () => {
  it('parses centipawn UCI scores', () => {
    expect(
      parseInfoLine('info depth 12 score cp -42 nodes 1200 pv e7e5 g1f3'),
    ).toEqual({
      depth: 12,
      score: -42,
      scoreType: 'cp',
      mate: null,
      pv: 'e7e5 g1f3',
      multipv: 1,
      alternatives: [{
        move: 'e7e5',
        score: -42,
        scoreType: 'cp',
        mate: null,
        depth: 12,
        pv: 'e7e5 g1f3',
        multipv: 1,
      }],
    })
  })

  it('converts mating scores to a stable magnitude', () => {
    const result = parseInfoLine('info depth 10 score mate 3 pv d8h4')
    expect(result?.score).toBe(99_700)
    expect(result?.mate).toBe(3)
  })

  it('ignores non-evaluation engine output', () => {
    expect(parseInfoLine('readyok')).toBeUndefined()
  })

  it('tracks MultiPV ranks and first moves', () => {
    const result = parseInfoLine(
      'info depth 12 multipv 2 score cp -18 pv e7e6 d2d4 d7d5',
    )
    expect(result?.multipv).toBe(2)
    expect(result?.alternatives[0]).toMatchObject({
      multipv: 2,
      move: 'e7e6',
      score: -18,
    })
  })
})
