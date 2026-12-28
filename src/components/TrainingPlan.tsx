import { useMemo, useState } from 'react'
import { Icon } from './Icons'
import { buildInsightsReport } from '../lib/patterns'
import {
  getCompletedPlanTasks,
  saveCompletedPlanTasks,
} from '../lib/storage'
import { createWeeklyTrainingPlan, type TrainingTaskType } from '../lib/trainingPlan'
import type { GameAnalysis } from '../types'

interface TrainingPlanProps {
  games: GameAnalysis[]
  username: string
  onReview: (game: GameAnalysis, ply: number) => void
}

const typeLabels: Record<TrainingTaskType, string> = {
  review: 'Revisión',
  calculation: 'Cálculo',
  technique: 'Técnica',
  practice: 'Práctica',
}

function loadCompleted(username: string): Set<string> {
  try {
    return new Set(getCompletedPlanTasks(username))
  } catch {
    return new Set()
  }
}

export default function TrainingPlan({
  games,
  username,
  onReview,
}: TrainingPlanProps) {
  const report = useMemo(() => buildInsightsReport(games, username), [games, username])
  const plan = useMemo(() => createWeeklyTrainingPlan(report, username), [report, username])
  const [completed, setCompleted] = useState(() => loadCompleted(username))
  const [saveError, setSaveError] = useState('')
  const completedCount = plan.tasks.filter((task) => completed.has(task.id)).length
  const progress = plan.tasks.length ? Math.round((completedCount / plan.tasks.length) * 100) : 0

  function toggleTask(taskId: string) {
    const next = new Set(completed)
    if (next.has(taskId)) next.delete(taskId)
    else next.add(taskId)
    try {
      saveCompletedPlanTasks(username, next)
      setCompleted(next)
      setSaveError('')
    } catch {
      setSaveError('El navegador no pudo guardar el progreso. Revisa el almacenamiento local.')
    }
  }

  return (
    <section className="training-plan">
      <div className="training-hero">
        <div>
          <span className="eyebrow">PLAN DE ESTA SEMANA</span>
          <h2>Convierte tus errores en una rutina.</h2>
          <p>
            Este plan prioriza <strong>{plan.focus.toLocaleLowerCase()}</strong> y adapta
            cada sesión a las partidas que acabas de analizar.
          </p>
        </div>
        <div className="plan-progress-card">
          <strong>{progress}%</strong>
          <span>{completedCount} de {plan.tasks.length} tareas</span>
          <div><i style={{ width: `${progress}%` }} /></div>
        </div>
      </div>

      <div className="plan-summary">
        <div><span>Tiempo total</span><strong>{Math.floor(plan.totalMinutes / 60)} h {plan.totalMinutes % 60} min</strong></div>
        <div><span>Sesiones</span><strong>{plan.tasks.length}</strong></div>
        <div><span>Enfoque</span><strong>{plan.focus}</strong></div>
        <div><span>Tiempo medio</span><strong>{Math.round(plan.totalMinutes / plan.tasks.length)} min/día</strong></div>
      </div>

      {saveError && <p className="message message--error" role="alert">{saveError}</p>}

      <div className="plan-timeline">
        {plan.tasks.map((task, index) => {
          const done = completed.has(task.id)
          const game = games.find((candidate) => candidate.id === task.exampleGameId)
          return (
            <article className={`plan-day ${done ? 'plan-day--done' : ''}`} key={task.id}>
              <div className="plan-day__marker">
                <span>{index + 1}</span>
              </div>
              <div className="plan-day__header">
                <div>
                  <span>{task.day}</span>
                  <h3>{task.title}</h3>
                </div>
                <div className="plan-day__meta">
                  <span>{typeLabels[task.type]}</span>
                  <strong>{task.durationMinutes} min</strong>
                </div>
              </div>
              <p>{task.description}</p>
              <div className="plan-goal">
                <span>CRITERIO DE ÉXITO</span>
                <p>{task.goal}</p>
              </div>
              <div className="plan-day__actions">
                {game && task.examplePly && (
                  <button type="button" onClick={() => onReview(game, task.examplePly!)}>
                    Abrir posición de práctica →
                  </button>
                )}
                <button
                  type="button"
                  className="complete-task"
                  onClick={() => toggleTask(task.id)}
                >
                  {done ? <><Icon name="check" /> Completada</> : 'Marcar como completada'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
