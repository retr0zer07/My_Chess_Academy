import type { MoveAssessment } from '../types'
import { expectedScore } from './analyze'

/** Engine scores are stored from the side to move; these are always from White's side. */
export function whiteEvaluation(move: MoveAssessment, moment: 'before' | 'after'): number {
  const score = moment === 'before' ? move.evaluationBefore : move.evaluationAfter
  return move.color === 'white' ? score : -score
}

export function whiteShare(score: number): number {
  return expectedScore(score) * 100
}

export function evaluationText(score: number): string {
  if (Math.abs(score) >= 90_000) {
    return `${score < 0 ? '-' : ''}M${Math.ceil((100_000 - Math.abs(score)) / 100)}`
  }
  const displayed = (Math.abs(score) / 100).toFixed(2)
  if (displayed === '0.00') return displayed
  return `${score > 0 ? '+' : '-'}${displayed}`
}
