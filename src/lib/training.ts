import { explainMove, type LessonCategory } from './review'
import type { GameAnalysis, MoveAssessment } from '../types'

export interface TrainingExercise {
  id: string
  gameId: string
  gameUrl: string
  opponent: string
  move: MoveAssessment
  category: LessonCategory
  prompt: string
  hint: string
  solution: string
  alternatives: string[]
}

export interface TrainingRecord {
  exerciseId: string
  attempts: number
  correct: number
  streak: number
  nextReviewAt: number
  lastResult: 'correct' | 'retry'
}

export type TrainingProgress = Record<string, TrainingRecord>

function userColor(game: GameAnalysis, username: string) {
  return game.white.username.toLocaleLowerCase() === username.toLocaleLowerCase()
    ? 'white'
    : 'black'
}

export function createTrainingExercises(
  games: GameAnalysis[],
  username: string,
  progress: TrainingProgress = {},
  limit = 5,
): TrainingExercise[] {
  const due = games.flatMap((game) => {
    const color = userColor(game, username)
    const opponent = color === 'white' ? game.black.username : game.white.username
    return game.moves
      .filter(
        (move) =>
          move.color === color &&
          ['inaccuracy', 'mistake', 'blunder'].includes(move.verdict) &&
          move.alternatives.some((line) => line.move === move.bestMove),
      )
      .map((move) => {
        const lesson = explainMove(move)
        const id = `${game.id}:${move.ply}`
        const alternativeMoves = move.alternatives
          .filter((line) =>
            line.move !== move.uci &&
            (line.mate !== null || line.evaluation >= move.playedEvaluation + 25),
          )
          .map((line) => line.move)
        return {
          id,
          gameId: game.id,
          gameUrl: game.gameUrl,
          opponent,
          move,
          category: lesson.category,
          prompt: move.mateAfter !== null && move.mateAfter < 0
            ? 'Evita la amenaza de mate del rival.'
            : 'Encuentra la jugada más fuerte para continuar.',
          hint: lesson.category === 'hanging-piece'
            ? 'Mira qué pieza queda atacada tras la jugada original.'
            : lesson.category === 'forcing-attack' || lesson.category === 'mate'
              ? 'Empieza por jaques, capturas y amenazas.'
              : lesson.category === 'opening'
                ? 'Prioriza desarrollo, centro y seguridad del rey.'
                : lesson.category === 'endgame'
                  ? 'Activa la pieza menos activa, empezando por el rey si es seguro.'
                  : 'Compara actividad, amenazas y defensa antes de elegir.',
          solution: move.bestMove,
          alternatives: [move.bestMove, ...alternativeMoves].filter(
            (value, index, values) => values.indexOf(value) === index,
          ),
          dueAt: progress[id]?.nextReviewAt ?? 0,
          score:
            (progress[id]?.lastResult === 'retry' ? 100_000 : 0) +
            move.qualityDrop * 10_000 +
            (move.verdict === 'blunder' ? 25_000 : move.verdict === 'mistake' ? 10_000 : 0),
        }
      })
  })

  return due
    .filter((exercise) => exercise.dueAt <= Date.now())
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ dueAt: _dueAt, score: _score, ...exercise }) => exercise)
}

export function validateTrainingMove(
  exercise: TrainingExercise,
  uci: string,
): { correct: boolean; exact: boolean; feedback: string } {
  const exact = uci === exercise.solution
  const correct = exercise.alternatives.includes(uci)
  return {
    correct,
    exact,
    feedback: exact
      ? 'Perfecto: encontraste la primera opción del motor.'
      : correct
        ? 'Buena alternativa: conserva la idea y la evaluación principal.'
        : 'Todavía no. Busca amenazas, capturas y la pieza peor colocada antes de volver a intentar.',
  }
}

export function updateTrainingRecord(
  previous: TrainingProgress,
  exerciseId: string,
  correct: boolean,
  now = Date.now(),
): TrainingProgress {
  const record = previous[exerciseId]
  const streak = correct ? (record?.streak ?? 0) + 1 : 0
  const waitHours = correct ? Math.min(24 * 7, 4 * 2 ** streak) : 1
  return {
    ...previous,
    [exerciseId]: {
      exerciseId,
      attempts: (record?.attempts ?? 0) + 1,
      correct: (record?.correct ?? 0) + (correct ? 1 : 0),
      streak,
      nextReviewAt: now + waitHours * 60 * 60 * 1000,
      lastResult: correct ? 'correct' : 'retry',
    },
  }
}
