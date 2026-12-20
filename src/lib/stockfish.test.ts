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
})
