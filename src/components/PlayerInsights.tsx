import { useMemo } from 'react'
import { Icon, LogoMark, type IconName } from './Icons'
import { buildInsightsReport } from '../lib/patterns'
import type { LessonCategory } from '../lib/review'
import type { GameAnalysis } from '../types'

interface PlayerInsightsProps {
  games: GameAnalysis[]
  username: string
  onReview: (game: GameAnalysis, ply: number) => void
  section?: 'summary' | 'patterns'
}

function lossLabel(move: GameAnalysis['moves'][number]): string {
  return move.mateAfter !== null && move.mateAfter < 0
    ? 'permite mate'
    : `-${(move.centipawnLoss / 100).toFixed(1)} peones`
}

const phaseLabels = {
  opening: 'Apertura',
  middlegame: 'Medio juego',
  endgame: 'Final',
} as const

const categoryIcons: Record<LessonCategory, IconName | 'knight'> = {
  mate: 'king',
  'hanging-piece': 'pawn',
  'forcing-attack': 'bolt',
  'missed-capture': 'cross',
  'king-safety': 'king',
  tempo: 'clock',
  opening: 'knight',
  endgame: 'rook',
  position: 'diamond',
  accurate: 'check',
}

function CategoryIcon({ category }: { category: LessonCategory }) {
  const name = categoryIcons[category]
  return name === 'knight' ? <LogoMark /> : <Icon name={name} />
}

export default function PlayerInsights({
  games,
  username,
  onReview,
  section = 'summary',
}: PlayerInsightsProps) {
  const report = useMemo(
    () => buildInsightsReport(games, username),
    [games, username],
  )
  const priorityPattern = report.patterns[0]

  if (section === 'summary') return (
    <section className="insights-section">
      <div className="insights-hero">
        <div>
          <span className="eyebrow">TU MAPA DE MEJORA</span>
          <h2>Ya no es “suerte”. Son patrones que puedes entrenar.</h2>
          <p>{report.headline}</p>
        </div>
        <div className="insights-score">
          <strong>{report.averageAccuracy}%</strong>
          <span>precisión media</span>
        </div>
      </div>

      <div className="insights-metrics">
        <div><strong>{report.gamesAnalyzed}</strong><span>partidas revisadas</span></div>
        <div><strong>{report.movesAnalyzed}</strong><span>jugadas tuyas</span></div>
        <div><strong>{report.averageLoss}</strong><span>pérdida media</span></div>
        <div className="metric-danger"><strong>{report.blunders}</strong><span>errores graves</span></div>
        <div><strong>{report.mistakes}</strong><span>errores</span></div>
      </div>

      {priorityPattern && (
        <div className={`priority-pattern priority-pattern--${priorityPattern.severity}`}>
          <div className="priority-pattern__icon"><CategoryIcon category={priorityPattern.category} /></div>
          <div className="priority-pattern__copy">
            <span>PRIORIDAD #1</span>
            <h3>{priorityPattern.title}</h3>
            <p>
              Ocurre <strong>{priorityPattern.count} veces</strong> en{' '}
              <strong>{priorityPattern.affectedGames} de {report.gamesAnalyzed}</strong>{' '}
              partidas.{' '}
              {priorityPattern.category === 'mate' ? (
                <>El patrón contiene <strong>redes de mate forzadas</strong>.</>
              ) : (
                <>Cada incidente cuesta de media{' '}
                  <strong>{(priorityPattern.averageLoss / 100).toFixed(1)} peones</strong>.</>
              )}
            </p>
            <div className="priority-advice">
              <strong>Qué hacer esta semana</strong>
              <p>{priorityPattern.recommendation}</p>
            </div>
          </div>
          <div className="priority-pattern__exercise">
            <span>EJERCICIO</span>
            <p>{priorityPattern.exercise}</p>
          </div>
        </div>
      )}
    </section>
  )

  return (
    <section className="insights-section insights-section--patterns">
      <div className="insight-grid">
        <article className="phase-report">
          <div className="insight-card-heading">
            <span>MAPA POR FASE</span>
            <h3>¿Cuándo cuesta más?</h3>
          </div>
          {report.phaseInsights.map((phase) => {
            const errorRate = phase.moves ? (phase.errors / phase.moves) * 100 : 0
            return (
              <div className="phase-row" key={phase.phase}>
                <div className="phase-row__header">
                  <strong>{phaseLabels[phase.phase]}</strong>
                  <span>{phase.errors} incidencias / {phase.moves} jugadas</span>
                </div>
                <div className="phase-bar">
                  <span style={{ width: `${Math.min(100, errorRate * 2.6)}%` }} />
                </div>
                <div className="phase-row__footer">
                  <span>{errorRate.toFixed(1)}% con pérdida</span>
                  <span>{(phase.averageLoss / 100).toFixed(2)} peones de promedio</span>
                </div>
              </div>
            )
          })}
          <div className="side-strength">
            <span>Color más sólido</span>
            <strong>
              {report.strongestSide === 'balanced'
                ? 'Equilibrado'
                : report.strongestSide === 'white'
                  ? 'Blancas'
                  : 'Negras'}
            </strong>
          </div>
        </article>

        <article className="pattern-list">
          <div className="insight-card-heading">
            <span>PATRONES DETECTADOS</span>
            <h3>Frecuencia y gravedad</h3>
          </div>
          {report.patterns.length === 0 ? (
            <p className="insights-empty">No se detectaron patrones negativos repetidos.</p>
          ) : (
            report.patterns.map((pattern, index) => (
              <div className="pattern-row" key={pattern.category}>
                <span className="pattern-rank">{String(index + 1).padStart(2, '0')}</span>
                <div className="pattern-icon"><CategoryIcon category={pattern.category} /></div>
                <div className="pattern-copy">
                  <strong>{pattern.title}</strong>
                  <span>{pattern.affectedPercent}% de partidas · {pattern.count} incidencias</span>
                  <div className="pattern-bar">
                    <span style={{ width: `${Math.min(100, pattern.count / Math.max(1, report.inaccuracies + report.mistakes + report.blunders) * 180)}%` }} />
                  </div>
                </div>
                <span className={`severity-pill severity-pill--${pattern.severity}`}>
                  {pattern.severity === 'critical' ? 'Crítica' : pattern.severity === 'high' ? 'Alta' : pattern.severity === 'medium' ? 'Media' : 'Baja'}
                </span>
              </div>
            ))
          )}
        </article>
      </div>

      {report.patterns.length > 0 && (
        <div className="pattern-evidence">
          <div className="insight-card-heading">
            <span>CASOS QUE LO DEMUESTRAN</span>
            <h3>Abre la evidencia, no solo el número</h3>
          </div>
          <div className="evidence-list">
            {report.patterns.flatMap((pattern) =>
              pattern.examples.map((example) => {
                const game = games.find((candidate) => candidate.id === example.gameId)
                if (!game) return null
                return (
                  <button
                    key={`${pattern.category}-${example.gameId}-${example.move.ply}`}
                    type="button"
                    onClick={() => onReview(game, example.move.ply)}
                  >
                    <span className={`severity-dot severity-dot--${pattern.severity}`} />
                    <div>
                      <strong>
                        {example.move.moveNumber}{example.move.color === 'black' ? '…' : '.'}{' '}
                        {example.move.san} vs {example.opponent}
                      </strong>
                      <span>{pattern.title} · {lossLabel(example.move)}</span>
                    </div>
                    <b>Ver posición →</b>
                  </button>
                )
              }),
            ).slice(0, 6)}
          </div>
        </div>
      )}
    </section>
  )
}
