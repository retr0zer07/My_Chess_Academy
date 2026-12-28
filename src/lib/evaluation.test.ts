import { describe, expect, it } from 'vitest'
import type { MoveAssessment } from '../types'
import { evaluationText, whiteEvaluation, whiteShare } from './evaluation'

describe('evaluation from White\'s side', () => {
  it('flips scores stored from Black\'s perspective', () => {
    const move = { color: 'black', evaluationBefore: 50, evaluationAfter: -300 } as MoveAssessment
    expect(whiteEvaluation(move, 'before')).toBe(-50)
    expect(whiteEvaluation(move, 'after')).toBe(300)
  })

  it('formats advantages and mates for either side', () => {
    expect([130, -130, 0, 99_800, -99_800].map(evaluationText)).toEqual([
      '+1.30', '-1.30', '0.00', 'M2', '-M2',
    ])
    expect(whiteShare(-99_800)).toBe(0)
  })
})
