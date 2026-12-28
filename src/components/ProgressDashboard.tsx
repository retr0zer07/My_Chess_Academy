import { useMemo } from 'react'
import { Icon } from './Icons'
import { buildProgressReport, type AnalysisSnapshot } from '../lib/progress'
import { getProgressSnapshots } from '../lib/storage'

interface ProgressDashboardProps {
  username: string
  refreshKey: number
}

function signed(value: number, suffix = ''): string {
  return `${value > 0 ? '+' : ''}${value}${suffix}`
}

function TrendChart({
  snapshots,
}: {
  snapshots: AnalysisSnapshot[]
}) {
  const values = snapshots.map((snapshot) => snapshot.accuracy)
  const min = Math.min(...values, 50)
  const max = Math.max(...values, 100)
  const range = Math.max(1, max - min)
  const points = snapshots.map((snapshot, index) => ({
    x: snapshots.length === 1 ? 50 : (index / (snapshots.length - 1)) * 100,
    y: 90 - ((snapshot.accuracy - min) / range) * 70,
  }))
  const line = points.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `0,100 ${line} 100,100`
  return (
    <div className="accuracy-chart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Evolución de precisión">
        <defs>
          <linearGradient id="accuracy-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c7ad67" stopOpacity=".28" />
            <stop offset="100%" stopColor="#c7ad67" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={area} fill="url(#accuracy-area)" />
        <polyline points={line} fill="none" stroke="#c7ad67" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {points.map((point, index) => (
          <circle key={snapshots[index].id} cx={point.x} cy={point.y} r="1.9" fill="#e1d09a" />
        ))}
      </svg>
      <div className="accuracy-chart__labels">
        {snapshots.map((snapshot, index) => (
          <span key={snapshot.id}>
            {index === 0 || index === snapshots.length - 1
              ? new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(snapshot.analyzedAt)
              : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function ProgressDashboard({
  username,
  refreshKey: _refreshKey,
}: ProgressDashboardProps) {
  const report = useMemo(() => {
    try {
      return buildProgressReport(getProgressSnapshots(), username)
    } catch {
      return undefined
    }
  }, [username, _refreshKey])
  if (!report) {
    return (
      <section className="progress-empty">
        <span><Icon name="trend" /></span>
        <h2>Aún no hay historial suficiente</h2>
        <p>El primer análisis quedará guardado automáticamente como punto de partida.</p>
      </section>
    )
  }

  const { latest, previous, delta } = report
  const winRate = latest.games ? Math.round((latest.wins / latest.games) * 100) : 0
  const accuracyChange = delta.accuracy >= 0
  const lossChange = delta.averageLoss <= 0

  return (
    <section className="progress-dashboard">
      <div className="progress-hero">
        <div>
          <span className="eyebrow">PROGRESO HISTÓRICO</span>
          <h2>Compara el proceso, no una sola partida.</h2>
          <p>
            {previous
              ? 'Cada análisis nuevo se compara con tu sesión anterior para mostrar si estás tomando mejores decisiones.'
              : 'Este es tu punto de partida. Repite el análisis cuando tengas nuevas partidas para medir la evolución.'}
          </p>
        </div>
        <div className="progress-current-score">
          <strong>{latest.accuracy}%</strong>
          <span>última precisión</span>
        </div>
      </div>

      <div className="progress-deltas">
        <div className={accuracyChange ? 'positive' : 'negative'}>
          <span>Precisión</span>
          <strong>{signed(delta.accuracy, ' pts')}</strong>
        </div>
        <div className={lossChange ? 'positive' : 'negative'}>
          <span>Pérdida media</span>
          <strong>{signed(delta.averageLoss, ' cp')}</strong>
        </div>
        <div className={delta.errors <= 0 ? 'positive' : 'negative'}>
          <span>Errores y graves</span>
          <strong>{signed(delta.errors)}</strong>
        </div>
        <div className={delta.winRate >= 0 ? 'positive' : 'negative'}>
          <span>Rendimiento</span>
          <strong>{signed(Math.round(delta.winRate), '%')}</strong>
        </div>
      </div>

      <div className="progress-grid">
        <article className="trend-card">
          <div className="insight-card-heading">
            <span>PRECISIÓN EN EL TIEMPO</span>
            <h3>{report.snapshots.length === 1 ? 'Tu primera medición' : `${report.snapshots.length} análisis comparables`}</h3>
          </div>
          <TrendChart snapshots={report.snapshots} />
        </article>

        <article className="progress-split">
          <div className="insight-card-heading">
            <span>ÚLTIMA SESIÓN</span>
            <h3>Resumen de resultados</h3>
          </div>
          <div className="result-ring">
            <span style={{ width: `${winRate}%` }} />
          </div>
          <div className="result-counts">
            <div><strong>{latest.wins}</strong><span>victorias</span></div>
            <div><strong>{latest.draws}</strong><span>tablas</span></div>
            <div><strong>{latest.losses}</strong><span>derrotas</span></div>
          </div>
          <div className="session-facts">
            <span><b>{latest.moves}</b> jugadas revisadas</span>
            <span><b>{latest.inaccuracies}</b> imprecisiones</span>
            <span><b>{latest.exercisesCorrect}/{latest.exercisesAttempted}</b> ejercicios correctos</span>
            <span><b>{latest.planTasksCompleted}</b> tareas del plan</span>
          </div>
        </article>
      </div>

      <div className="progress-timeline">
        <div className="insight-card-heading">
          <span>LÍNEA DE TIEMPO</span>
          <h3>Tus sesiones guardadas</h3>
        </div>
        {[...report.snapshots].reverse().map((snapshot) => (
          <div className="progress-session" key={snapshot.id}>
            <span className="progress-session__dot" />
            <div>
              <strong>{new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(snapshot.analyzedAt)}</strong>
              <span>{snapshot.games} partidas · {snapshot.moves} jugadas</span>
            </div>
            <div className="progress-session__metric"><strong>{snapshot.accuracy}%</strong><span>precisión</span></div>
            <div className="progress-session__metric"><strong>{snapshot.averageLoss}</strong><span>pérdida</span></div>
            <div className="progress-session__metric"><strong>{snapshot.mistakes + snapshot.blunders}</strong><span>errores</span></div>
          </div>
        ))}
      </div>
    </section>
  )
}
