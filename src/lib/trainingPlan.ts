import type { LessonCategory } from './review'
import type { ErrorPattern, InsightsReport } from './patterns'

export type TrainingTaskType = 'review' | 'calculation' | 'technique' | 'practice'

export interface TrainingTask {
  id: string
  day: string
  durationMinutes: number
  type: TrainingTaskType
  title: string
  description: string
  goal: string
  category?: LessonCategory
  exampleGameId?: string
  examplePly?: number
}

export interface WeeklyTrainingPlan {
  username: string
  createdAt: number
  title: string
  focus: string
  totalMinutes: number
  tasks: TrainingTask[]
}

const taskDays = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
]

const trainingLabels: Record<
  Exclude<LessonCategory, 'accurate'>,
  { title: string; drill: string; goal: string }
> = {
  mate: {
    title: 'Cálculo de redes de mate',
    drill: 'Elige las posiciones de mate detectadas. Sin mover piezas, calcula jaques, respuestas y la línea final.',
    goal: 'Encontrar el mate o la defensa antes de revelar la recomendación.',
  },
  'hanging-piece': {
    title: 'Barrido de material colgado',
    drill: 'Revisa tus posiciones de material colgado y enumera atacantes, defensores y capturas de ambos bandos.',
    goal: 'Detectar la pieza sin defensa antes de mover.',
  },
  'forcing-attack': {
    title: 'Jaques, capturas y amenazas',
    drill: 'Calcula primero todas las jugadas forzadas del rival, sin mover las piezas en pantalla.',
    goal: 'Nombrar al menos tres respuestas forzadas candidatas.',
  },
  'missed-capture': {
    title: 'Capturas y recapturas',
    drill: 'Vuelve a las oportunidades perdidas y cuenta material tras cada orden de capturas.',
    goal: 'Elegir una captura favorable y explicar la recaptura.',
  },
  'king-safety': {
    title: 'Seguridad del rey',
    drill: 'Dibuja casillas de entrada, baterías y jaques alrededor del rey antes de consultar el motor.',
    goal: 'Justificar el movimiento del rey con una amenaza concreta.',
  },
  tempo: {
    title: 'Coordinación y uso del tiempo',
    drill: 'Compara tu jugada con la recomendada y explica qué pieza se activa o qué tarea se resuelve.',
    goal: 'Distinguir una mejora activa de una maniobra cómoda.',
  },
  opening: {
    title: 'Ritmo de apertura',
    drill: 'Reconstruye las aperturas afectadas y marca centro, pieza desarrollada, enroque y conexión de torres.',
    goal: 'Explicar la tarea de apertura de cada jugada.',
  },
  endgame: {
    title: 'Técnica de final',
    drill: 'Vuelve a los finales, identifica la pieza peor colocada y calcula dos respuestas del rival antes de mover.',
    goal: 'Activar rey o pieza y nombrar el peón/casilla decisiva.',
  },
  position: {
    title: 'Plan y decisión posicional',
    drill: 'Formula el objetivo de ambos bandos y compara tu plan con la jugada recomendada del motor.',
    goal: 'Expresar el plan en una frase antes de mover.',
  },
}

function patternTask(pattern: ErrorPattern, index: number): TrainingTask {
  const label = trainingLabels[pattern.category as Exclude<LessonCategory, 'accurate'>]
  const example = pattern.examples[0]
  return {
    id: `pattern-${pattern.category}`,
    day: taskDays[index % taskDays.length],
    durationMinutes: index === 0 ? 25 : 18,
    type: index === 0 ? 'calculation' : 'review',
    title: label.title,
    description: `${label.drill} ${pattern.count} incidencias aparecen en tu muestra.`,
    goal: label.goal,
    category: pattern.category,
    exampleGameId: example?.gameId,
    examplePly: example?.move.ply,
  }
}

export function createWeeklyTrainingPlan(
  report: InsightsReport,
  username: string,
): WeeklyTrainingPlan {
  const topPatterns = report.patterns.slice(0, 4)
  const tasks = topPatterns.map(patternTask)
  const weakestPhase = [...report.phaseInsights].sort((left, right) => {
    const leftRate = left.moves ? left.errors / left.moves : 0
    const rightRate = right.moves ? right.errors / right.moves : 0
    return rightRate - leftRate
  })[0]
  const focus = topPatterns[0]?.title ?? 'proceso de decisión'

  tasks.push({
    id: 'phase-review',
    day: 'Viernes',
    durationMinutes: 20,
    type: 'technique',
    title: `Revisión de ${weakestPhase?.phase === 'opening' ? 'apertura' : weakestPhase?.phase === 'endgame' ? 'final' : 'medio juego'}`,
    description:
      'Repasa las partidas donde más subió la pérdida media en esta fase. Busca un punto de inflexión repetido.',
    goal: 'Identificar dos posiciones y verbalizar el plan antes de mover.',
  })

  tasks.push({
    id: 'slow-game',
    day: 'Sábado',
    durationMinutes: 35,
    type: 'practice',
    title: 'Partida lenta con protocolo',
    description:
      'Juega una partida a 15+10. Antes de cada jugada anota amenazas, pieza peor colocada y respuesta rival.',
    goal: 'Completar la partida sin saltarte el protocolo de cálculo.',
  })

  tasks.push({
    id: 'weekly-review',
    day: 'Domingo',
    durationMinutes: 15,
    type: 'review',
    title: 'Cierre semanal',
    description:
      `Revisa tus errores, escribe si el patrón "${focus}" apareció menos y prepara el objetivo de la próxima semana.`,
    goal: 'Registrar una mejora concreta y un ejemplo de partida.',
  })

  const ordered = taskDays
    .flatMap((day) => tasks.filter((task) => task.day === day))
    .map((task, index) => ({ ...task, id: `${task.id}-${index}` }))

  return {
    username,
    createdAt: Date.now(),
    title: 'Tu semana de entrenamiento',
    focus,
    totalMinutes: ordered.reduce((total, task) => total + task.durationMinutes, 0),
    tasks: ordered,
  }
}
