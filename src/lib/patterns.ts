import type { GameAnalysis, MoveAssessment, PlayerColor } from '../types'
import { explainMove, gamePhase, type GamePhase, type LessonCategory } from './review'

export type Severity = 'critical' | 'high' | 'medium' | 'low'

export interface PatternExample {
  gameId: string
  gameUrl: string
  opponent: string
  move: MoveAssessment
}

export interface ErrorPattern {
  category: LessonCategory
  title: string
  count: number
  severity: Severity
  averageLoss: number
  affectedGames: number
  affectedPercent: number
  recommendation: string
  exercise: string
  examples: PatternExample[]
}

export interface PhaseInsight {
  phase: GamePhase
  moves: number
  errors: number
  averageLoss: number
  blunders: number
}

export interface InsightsReport {
  gamesAnalyzed: number
  movesAnalyzed: number
  averageAccuracy: number
  averageLoss: number
  inaccuracies: number
  mistakes: number
  blunders: number
  strongestSide: PlayerColor | 'balanced'
  phaseInsights: PhaseInsight[]
  patterns: ErrorPattern[]
  headline: string
}

interface PatternBucket {
  moves: Array<{ game: GameAnalysis; move: MoveAssessment; opponent: string }>
  lessons: ReturnType<typeof explainMove>[]
}

const patternCopy: Record<
  Exclude<LessonCategory, 'accurate'>,
  { title: string; recommendation: string; exercise: string }
> = {
  mate: {
    title: 'Amenazas de mate',
    recommendation:
      'Antes de cada jugada, enumera los jaques del rival y sus amenazas contra el rey. En posiciones agudas, calcula una respuesta forzada más allá de lo visible.',
    exercise: 'Repite las posiciones de mate sin motor. Anota todas las líneas forzadas antes de consultar la solución.',
  },
  'hanging-piece': {
    title: 'Material colgado',
    recommendation:
      'Haz un barrido final antes de mover: ¿qué pieza acabas de atacar, cuál queda indefensa y qué captura tiene el rival?',
    exercise: 'Busca todas las capturas posibles para ambos bandos en cada posición, empezando por las piezas de mayor valor.',
  },
  'forcing-attack': {
    title: 'Jaques y ataques forzados',
    recommendation:
      'No calcules solo tu plan. Responde a jaques, capturas y amenazas antes de elegir una maniobra tranquila.',
    exercise: 'Practica posiciones calculando primero las tres respuestas forzadas del rival.',
  },
  'missed-capture': {
    title: 'Capturas desaprovechadas',
    recommendation:
      'Revisa capturas y recapturas antes de hacer una mejora lenta. Calcula material, orden de cambios y respuesta del rival.',
    exercise: 'Selecciona la mejor captura en cinco posiciones propias y verifica la cuenta material tras la recaptura.',
  },
  'king-safety': {
    title: 'Seguridad del rey',
    recommendation:
      'Distingue entre mover al rey por seguridad concreta y moverlo por inercia. Prioriza cubrir casillas de entrada y desarrollar defensas.',
    exercise: 'Marca cada jaque, batería y casilla de entrada alrededor de tu rey antes de elegir una jugada.',
  },
  tempo: {
    title: 'Pérdida de tiempo y coordinación',
    recommendation:
      'Ordena candidatas por amenaza, defensa y mejora de la pieza pasiva. Evita avances de peón o maniobras sin objetivo inmediato.',
    exercise: 'En cada error, compara la casilla elegida con la recomendada y nombra qué pieza queda más activa.',
  },
  opening: {
    title: 'Ritmo de apertura',
    recommendation:
      'Completa centro, desarrollo y seguridad del rey. Comprueba si estás moviendo una pieza dos veces sin una razón forzada.',
    exercise: 'Reproduce las aperturas afectadas y explica la tarea de cada jugada: centro, desarrollo o enroque.',
  },
  endgame: {
    title: 'Técnica de final',
    recommendation:
      'Activa rey y pieza peor colocada; calcula casillas de entrada, peones pasados y zugzwang antes de defender pasivamente.',
    exercise: 'Juega las posiciones finales de nuevo desde la última transición, sin tocar las piezas hasta calcular dos respuestas.',
  },
  position: {
    title: 'Decisiones posicionales',
    recommendation:
      'Antes de mover, nombra el objetivo del rival y el tuyo. La jugada debe frenar una amenaza o crear una mejora concreta.',
    exercise: 'Formula en una frase cuál es el plan antes de buscar la recomendación; después compara ambos planes.',
  },
}

function playerColorFor(game: GameAnalysis, username: string): PlayerColor {
  return game.white.username.toLocaleLowerCase() === username.toLocaleLowerCase()
    ? 'white'
    : 'black'
}

function patternSeverity(averageLoss: number, count: number, blunders: number): Severity {
  if (averageLoss >= 250 || blunders >= 3 || count >= 12) return 'critical'
  if (averageLoss >= 120 || blunders >= 1 || count >= 7) return 'high'
  if (averageLoss >= 60 || count >= 3) return 'medium'
  return 'low'
}

export function buildInsightsReport(
  games: GameAnalysis[],
  username: string,
): InsightsReport {
  const normalizedGames = games.filter((game) =>
    [game.white.username, game.black.username].some(
      (name) => name.toLocaleLowerCase() === username.toLocaleLowerCase(),
    ),
  )
  const userMoves = normalizedGames.flatMap((game) => {
    const color = playerColorFor(game, username)
    const opponent = color === 'white' ? game.black.username : game.white.username
    return game.moves
      .filter((move) => move.color === color)
      .map((move) => ({ game, move, opponent }))
  })
  const errorMoves = userMoves.filter((item) =>
    ['inaccuracy', 'mistake', 'blunder'].includes(item.move.verdict),
  )
  const buckets = new Map<LessonCategory, PatternBucket>()

  for (const item of errorMoves) {
    const lesson = explainMove(item.move)
    const bucket = buckets.get(lesson.category) ?? { moves: [], lessons: [] }
    bucket.moves.push(item)
    bucket.lessons.push(lesson)
    buckets.set(lesson.category, bucket)
  }

  const patterns = [...buckets.entries()]
    .filter(([category]) => category !== 'accurate')
    .map(([category, bucket]): ErrorPattern => {
      const copy = patternCopy[category as Exclude<LessonCategory, 'accurate'>]
      const affectedIds = new Set(bucket.moves.map((item) => item.game.id))
      const averageLoss = Math.round(
        bucket.moves.reduce(
          (total, item) => total + Math.min(item.move.centipawnLoss, 600),
          0,
        ) /
          bucket.moves.length,
      )
      const examples = bucket.moves
        .sort((left, right) => right.move.centipawnLoss - left.move.centipawnLoss)
        .slice(0, 3)
        .map(({ game, move, opponent }) => ({
          gameId: game.id,
          gameUrl: game.gameUrl,
          opponent,
          move,
        }))
      const blunders = bucket.moves.filter((item) => item.move.verdict === 'blunder').length
      return {
        category,
        title: copy.title,
        count: bucket.moves.length,
        severity:
          category === 'mate'
            ? 'critical'
            : patternSeverity(averageLoss, bucket.moves.length, blunders),
        averageLoss,
        affectedGames: affectedIds.size,
        affectedPercent: normalizedGames.length
          ? Math.round((affectedIds.size / normalizedGames.length) * 100)
          : 0,
        recommendation: copy.recommendation,
        exercise: copy.exercise,
        examples,
      }
    })
    .sort((left, right) => {
      const score = (pattern: ErrorPattern) =>
        pattern.averageLoss * 0.6 + pattern.count * 35 + pattern.affectedPercent * 2
      return score(right) - score(left)
    })

  const phases: GamePhase[] = ['opening', 'middlegame', 'endgame']
  const phaseInsights = phases.map((phase): PhaseInsight => {
    const moves = userMoves.filter((item) => gamePhase(item.move) === phase)
    const errors = moves.filter((item) =>
      ['inaccuracy', 'mistake', 'blunder'].includes(item.move.verdict),
    )
    return {
      phase,
      moves: moves.length,
      errors: errors.length,
      averageLoss: moves.length
        ? Math.round(
            moves.reduce(
              (total, item) => total + Math.min(item.move.centipawnLoss, 600),
              0,
            ) / moves.length,
          )
        : 0,
      blunders: errors.filter((item) => item.move.verdict === 'blunder').length,
    }
  })

  const summaries = normalizedGames.map((game) =>
    playerColorFor(game, username) === 'white' ? game.white : game.black,
  )
  const sideLoss = { white: [] as number[], black: [] as number[] }
  for (const game of normalizedGames) {
    const color = playerColorFor(game, username)
    sideLoss[color].push(
      color === 'white' ? game.white.averageCentipawnLoss : game.black.averageCentipawnLoss,
    )
  }
  const sideAverage = (values: number[]) =>
    values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : Infinity
  const whiteLoss = sideAverage(sideLoss.white)
  const blackLoss = sideAverage(sideLoss.black)
  const strongestSide =
    Math.abs(whiteLoss - blackLoss) < 5
      ? 'balanced'
      : whiteLoss < blackLoss
        ? 'white'
        : 'black'
  const averageAccuracy = summaries.length
    ? Math.round(
        summaries.reduce((sum, summary) => sum + summary.accuracy, 0) / summaries.length,
      )
    : 0
  const averageLoss = summaries.length
    ? Math.round(
        summaries.reduce((sum, summary) => sum + summary.averageCentipawnLoss, 0) /
          summaries.length,
      )
    : 0
  const topPattern = patterns[0]

  return {
    gamesAnalyzed: normalizedGames.length,
    movesAnalyzed: userMoves.length,
    averageAccuracy,
    averageLoss,
    inaccuracies: summaries.reduce((sum, summary) => sum + summary.inaccuracies, 0),
    mistakes: summaries.reduce((sum, summary) => sum + summary.mistakes, 0),
    blunders: summaries.reduce((sum, summary) => sum + summary.blunders, 0),
    strongestSide,
    phaseInsights,
    patterns,
    headline: topPattern
      ? `Tu prioridad principal es mejorar ${topPattern.title.toLocaleLowerCase()}: aparece en ${topPattern.affectedPercent}% de las partidas.`
      : 'No aparecen patrones de error repetidos en este conjunto; mantén tu proceso de cálculo.',
  }
}
