import { useMemo } from 'react'
import { getTrainingProgress } from '../lib/storage'
import { createTrainingExercises } from '../lib/training'
import type { GameAnalysis } from '../types'

interface HomePanelProps {
  games: GameAnalysis[]
  username: string
  onTrain: () => void
  onPlay: () => void
  onOpenSummary: () => void
  onOpenPlan: () => void
}

export default function HomePanel({
  games,
  username,
  onTrain,
  onPlay,
  onOpenSummary,
  onOpenPlan,
}: HomePanelProps) {
  const exercises = useMemo(() => {
    let progress = {}
    try {
      progress = getTrainingProgress()
    } catch {
      // Without saved progress every exercise is simply considered due.
    }
    return createTrainingExercises(games, username, progress, Infinity)
  }, [games, username])
  const next = exercises[0]
  const lastAnalysis = Math.max(...games.map((game) => game.analyzedAt))

  return (
    <section className="home-panel" aria-labelledby="home-title">
      <div className="home-panel__intro">
        <span className="eyebrow">TU ACADEMIA</span>
        <h1 id="home-title">Hola, <em>{username}</em></h1>
        <p>
          {games.length} {games.length === 1 ? 'partida analizada' : 'partidas analizadas'} · último análisis:{' '}
          {new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(lastAnalysis)}
        </p>
        <div className="home-panel__links">
          <button type="button" onClick={onOpenSummary}>Ver mi análisis</button>
          <button type="button" onClick={onOpenPlan}>Plan semanal</button>
        </div>
      </div>
      <div className="home-panel__next">
        <span>TU PRÓXIMO EJERCICIO</span>
        {next ? (
          <>
            <h2>{next.prompt}</h2>
            <p>
              Jugada {next.move.moveNumber} de tu partida contra {next.opponent}.{' '}
              {exercises.length === 1 ? 'Es tu único ejercicio pendiente.' : `Tienes ${exercises.length} ejercicios pendientes.`}
            </p>
            <button type="button" onClick={onTrain}>Resolver ahora →</button>
          </>
        ) : (
          <>
            <h2>Estás al día</h2>
            <p>No tienes repasos pendientes. Juega una partida o analiza las más recientes.</p>
            <button type="button" onClick={onPlay}>Jugar contra Stockfish →</button>
          </>
        )}
      </div>
    </section>
  )
}
