import { describe, expect, it } from 'vitest'
import type { InsightsReport } from './patterns'
import { createWeeklyTrainingPlan } from './trainingPlan'

function report(): InsightsReport {
  return {
    gamesAnalyzed: 10,
    movesAnalyzed: 300,
    averageAccuracy: 82,
    averageLoss: 45,
    inaccuracies: 12,
    mistakes: 8,
    blunders: 2,
    strongestSide: 'white',
    phaseInsights: [
      { phase: 'opening', moves: 100, errors: 5, averageLoss: 30, blunders: 0 },
      { phase: 'middlegame', moves: 150, errors: 25, averageLoss: 70, blunders: 2 },
      { phase: 'endgame', moves: 50, errors: 3, averageLoss: 20, blunders: 0 },
    ],
    patterns: [
      {
        category: 'hanging-piece',
        title: 'Material colgado',
        count: 8,
        severity: 'high',
        averageLoss: 300,
        affectedGames: 6,
        affectedPercent: 60,
        recommendation: 'Revisa defensores.',
        exercise: 'Cuenta capturas.',
        examples: [],
      },
      {
        category: 'tempo',
        title: 'Pérdida de tiempo',
        count: 4,
        severity: 'medium',
        averageLoss: 90,
        affectedGames: 4,
        affectedPercent: 40,
        recommendation: 'Mejora actividad.',
        exercise: 'Compara piezas.',
        examples: [],
      },
    ],
    headline: 'Prueba',
  }
}

describe('createWeeklyTrainingPlan', () => {
  it('prioritizes the most important recurring pattern', () => {
    const plan = createWeeklyTrainingPlan(report(), 'learner')
    expect(plan.focus).toBe('Material colgado')
    expect(plan.tasks[0].title).toBe('Barrido de material colgado')
    expect(plan.totalMinutes).toBeGreaterThan(100)
  })

  it('includes phase review and slow practice', () => {
    const plan = createWeeklyTrainingPlan(report(), 'learner')
    expect(plan.tasks.some((task) => task.id.includes('phase-review'))).toBe(true)
    expect(plan.tasks.some((task) => task.id.includes('slow-game'))).toBe(true)
    expect(plan.tasks.find((task) => task.id.includes('phase-review'))?.title)
      .toContain('medio juego')
  })
})
