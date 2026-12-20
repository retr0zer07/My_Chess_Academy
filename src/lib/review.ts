import { Chess } from 'chess.js'
import type { MoveAssessment } from '../types'

export type GamePhase = 'opening' | 'middlegame' | 'endgame'

export interface MoveLesson {
  title: string
  problem: string
  recommendation: string
  exercise: string
  phase: GamePhase
  bestMoveSan: string
}

const pieceValues: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
}

export function gamePhase(move: MoveAssessment): GamePhase {
  const chess = new Chess(move.fenBefore)
  const nonPawns = chess
    .board()
    .flat()
    .filter((piece) => piece && piece.type !== 'p' && piece.type !== 'k')
  if (nonPawns.length <= 6) return 'endgame'
  if (move.moveNumber <= 12) return 'opening'
  return 'middlegame'
}

export function uciToSan(fen: string, uci: string): string {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return uci
  try {
    return new Chess(fen).move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    }).san
  } catch {
    return uci
  }
}

function materialBalance(fen: string): number {
  return new Chess(fen)
    .board()
    .flat()
    .reduce(
      (balance, piece) =>
        piece
          ? balance + pieceValues[piece.type] * (piece.color === 'w' ? 1 : -1)
          : balance,
      0,
    )
}

export function explainMove(move: MoveAssessment): MoveLesson {
  const phase = gamePhase(move)
  const bestMoveSan = uciToSan(move.fenBefore, move.bestMove)
  const materialBefore = materialBalance(move.fenBefore)
  const materialAfter = materialBalance(move.fenAfter)
  const materialSwing = Math.abs(
    move.color === 'white'
      ? materialAfter - materialBefore
      : materialBefore - materialAfter,
  )
  const severe = move.verdict === 'blunder'

  let title = 'Concede iniciativa sin compensación'
  let problem = `Tu ${move.san} permite que la posición empeore ${(move.centipawnLoss / 100).toFixed(1)} peones.`
  let recommendation =
    'Antes de mover, revisa las amenazas directas del rival y compara tu jugada candidata con la mejor respuesta disponible.'
  let exercise = 'Tómate un minuto, tapa la recomendación y busca la jugada más forzada en esta posición.'

  if (materialSwing >= 1) {
    title = 'Pérdida de material'
    problem = `${move.san} entrega o permite ganar material al rival. La pérdida técnica equivale a ${materialSwing.toFixed(1)} punto(s).`
    recommendation =
      'Comprueba en orden: capturas, jaques y amenazas. Pregunta qué pieza queda sin defensa después de tu movimiento.'
    exercise = 'Reconstruye la posición y enumera todas las capturas disponibles para ambos bandos antes de mover.'
  } else if (phase === 'opening') {
    title = 'Decisión de apertura imprecisa'
    problem = `${move.san} reduce la actividad o rompe el ritmo normal de desarrollo antes del medio juego.`
    recommendation =
      'Prioriza centro, desarrollo de piezas menores, seguridad del rey y conexión de torres antes de iniciar una maniobra.'
    exercise = 'Explica en una frase qué piezas se desarrollan y cómo se completa el enroque tras la mejora.'
  } else if (phase === 'endgame') {
    title = 'Precisión insuficiente en el final'
    problem = `${move.san} dificulta la actividad del rey o la coordinación de las piezas restantes.`
    recommendation =
      'Activa el rey, crea un peón pasado o mejora la pieza peor colocada. Evita retrocesos automáticos sin calcular.'
    exercise = 'Escribe la mejora de la pieza más pasiva y calcula dos respuestas defensivas del rival.'
  } else if (move.san.endsWith('+')) {
    title = 'Ataque que permite respuesta'
    problem = `El jaque ${move.san} parece forzado, pero no conserva la ventaja porque el rival dispone de una defensa precisa.`
    recommendation =
      'No juegues un jaque solo porque existe. Calcula la respuesta obligatoria y evalúa si gana tiempo o solo mejora al rival.'
    exercise = 'Calcula las tres casillas de escape, bloqueos y capturas posibles contra tu jaque.'
  }

  if (severe) {
    title = `Error grave: ${title.toLowerCase()}`
    exercise = `Antes de buscar ${bestMoveSan}, identifica la amenaza rival que crea el error. ${exercise}`
  }

  return {
    title,
    problem,
    recommendation,
    exercise,
    phase,
    bestMoveSan,
  }
}
