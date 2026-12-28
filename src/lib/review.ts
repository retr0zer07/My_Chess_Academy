import { aPiece, capitalize, thePiece } from './pieces'
import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import type { MoveAssessment } from '../types'

export type GamePhase = 'opening' | 'middlegame' | 'endgame'
export type LessonCategory =
  | 'mate'
  | 'hanging-piece'
  | 'forcing-attack'
  | 'missed-capture'
  | 'king-safety'
  | 'tempo'
  | 'opening'
  | 'endgame'
  | 'position'
  | 'accurate'

export interface MoveLesson {
  title: string
  category: LessonCategory
  problem: string
  consequence: string
  recommendation: string
  exercise: string
  phase: GamePhase
  bestMoveSan: string
  responseSan: string
  bestLineSan: string
}

const pieceValues: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
}

const pieceNames: Record<string, string> = {
  p: 'peón',
  n: 'caballo',
  b: 'alfil',
  r: 'torre',
  q: 'dama',
  k: 'rey',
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

function playUciLine(fen: string, line: string, limit = 8): Move[] {
  const chess = new Chess(fen)
  const moves: Move[] = []
  for (const uci of line.trim().split(/\s+/).slice(0, limit)) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) break
    try {
      moves.push(
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        }),
      )
    } catch {
      break
    }
  }
  return moves
}

export function lineToSan(fen: string, line: string, limit = 5): string {
  return playUciLine(fen, line, limit).map((move) => move.san).join(' ')
}

function bestMove(fen: string, uci: string): Move | undefined {
  return playUciLine(fen, uci, 1)[0]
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

function netMaterialForMover(
  fen: string,
  line: string,
  moverColor: MoveAssessment['color'],
): number {
  const before = materialBalance(fen)
  const chess = new Chess(fen)
  for (const uci of line.trim().split(/\s+/).slice(0, 6)) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) break
    try {
      chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      })
    } catch {
      break
    }
  }
  const after = materialBalance(chess.fen())
  const swing = after - before
  return moverColor === 'white' ? swing : -swing
}

function formatMate(distance: number): string {
  const moves = Math.max(1, Math.abs(distance))
  return `mate en ${moves}`
}

export function explainMove(move: MoveAssessment): MoveLesson {
  const phase = gamePhase(move)
  const bestMoveSan = uciToSan(move.fenBefore, move.bestMove)
  const recommended = bestMove(move.fenBefore, move.bestMove)
  const responseMoves = playUciLine(move.fenAfter, move.responseLine)
  const opponentReply = responseMoves[0]
  const responseSan = opponentReply?.san ?? '—'
  const bestLineSan = lineToSan(move.fenBefore, move.principalVariation)
  const actual = bestMove(move.fenBefore, move.uci)
  const bestLineMaterialGain = netMaterialForMover(
    move.fenBefore,
    move.principalVariation,
    move.color,
  )

  let category: LessonCategory = 'position'
  let title = 'Concede actividad y ventajas prácticas'
  let problem = `${move.san} no responde al objetivo más importante de la posición y deja de ganar el equivalente a ${(move.centipawnLoss / 100).toFixed(1)} peones.`
  let consequence = responseSan === '—'
    ? `Stockfish prefiere ${bestMoveSan} para conservar la posición.`
    : `Después de ${move.san}, la respuesta principal del rival es ${responseSan}.`
  let recommendation =
    'Compara primero las jugadas que crean una amenaza inmediata. Si ninguna lo exige, mejora tu pieza peor colocada sin regalar actividad.'
  let exercise =
    `Encuentra ${bestMoveSan} sin mirar la línea. Después explica qué amenaza crea o qué problema evita.`

  if (move.verdict === 'excellent' || move.verdict === 'good') {
    category = 'accurate'
    title = move.uci === move.bestMove
      ? `${move.san} coincide con la primera opción`
      : `${move.san} es una alternativa plenamente jugable`
    problem =
      move.uci === move.bestMove
        ? 'La jugada coincide con la recomendación principal del motor.'
        : `Stockfish prefiere ${bestMoveSan}, pero la diferencia práctica es pequeña y no justifica llamar error a ${move.san}.`
    consequence =
      `La pérdida práctica estimada es de ${Math.round(move.qualityDrop * 100)}%. En esta profundidad puede ser una preferencia del motor, no una refutación.`
    recommendation =
      'Conserva tu plan y usa la diferencia para comparar criterios. No corrijas una jugada buena solo porque otra variante evalúe unos centipeones mejor.'
    exercise =
      `Explica qué problema resuelve ${move.san}; después compara con ${bestMoveSan} sin asumir que una sola opción es obligatoria.`
  } else if (move.mateAfter !== null && move.mateAfter < 0) {
    category = 'mate'
    const reply = opponentReply ? ` La primera jugada es ${opponentReply.san}.` : ''
    title = `Permites ${formatMate(move.mateAfter)}`
    problem = `${move.san} deja una red de mate forzada para el rival.${reply} Ya no hay defensa que cambie el desenlace con juego correcto.`
    consequence = `Tras ${move.san}${responseSan !== '—' ? ` ${responseSan}` : ''}, la línea termina en jaque mate.`
    recommendation =
      `Descarta ${move.san} y usa ${bestMoveSan}. Antes de cada movimiento, busca los jaques y capturas del rival; una sola defensa omitida puede provocar mate.`
    exercise =
      `Calcula todas las respuestas de jaque contra tu rey. Encuentra qué línea detiene ${formatMate(move.mateAfter)} y solo entonces comprueba ${bestMoveSan}.`
  } else if (
    move.mateBefore !== null &&
    move.mateBefore > 0 &&
    (move.mateAfter === null || move.mateAfter <= 0)
  ) {
    category = 'mate'
    title = `Desaprovechas ${formatMate(move.mateBefore)}`
    problem = `Antes de ${move.san} había una combinación forzada de mate, comenzando por ${bestMoveSan}. Tu jugada deja escapar la oportunidad.`
    consequence = `La línea ganadora comienza con ${bestLineSan}.`
    recommendation =
      'Prioriza los jaques y amenaza de mate antes de realizar una jugada lenta. Calcula las respuestas obligatorias hasta que el ataque termine o quede refutado.'
    exercise =
      `Vuelve a la posición anterior y encuentra ${bestMoveSan}. Continúa la variante forzada sin permitir movimientos defensivos tranquilos.`
  } else if (
    opponentReply?.captured &&
    pieceValues[opponentReply.captured] >= 1
  ) {
    category = 'hanging-piece'
    const capturedName = pieceNames[opponentReply.captured]
    const capturedValue = pieceValues[opponentReply.captured]
    title = `Dejas ${aPiece(capturedName)} sin defensa en ${opponentReply.to}`
    problem =
      `${move.san} permite inmediatamente ${opponentReply.san}, que captura tu ${capturedName} en ${opponentReply.to}. La pérdida directa es de ${capturedValue} punto(s).`
    consequence =
      opponentReply.after
        ? `En la línea principal, esa captura reduce tu material o fuerza una defensa inferior. ${bestMoveSan} evita la pérdida.`
        : `${bestMoveSan} mantiene la pieza o exige una compensación distinta.`
    recommendation =
      'Después de elegir una jugada, revisa todas las capturas del rival. Cuenta defensores y atacantes de la casilla antes de mover una pieza a terreno indefenso.'
    exercise =
      `En la posición anterior, señala qué pieza queda atacada por ${opponentReply.san} y encuentra una forma de defenderla o retirarla con tiempo.`
  } else if (opponentReply?.san.includes('+') || opponentReply?.san.includes('#')) {
    category = 'forcing-attack'
    title = opponentReply.san.includes('#')
      ? 'Permites mate inmediato'
      : `Permites el jaque ${opponentReply.san}`
    problem =
      `${move.san} concede al rival una jugada forzada: ${opponentReply.san}. Ese jaque gana tiempo, obliga a tu rey a responder o inicia una combinación.`
    consequence =
      responseMoves.length > 1
        ? `La continuación es ${responseMoves.map((reply) => reply.san).slice(0, 4).join(' ')}.`
        : `La defensa inmediata pasa por responder a ${opponentReply.san}.`
    recommendation =
      'Antes de mover, busca todos los jaques rivales posteriores, especialmente los que atacan casillas cercanas a tu rey o abren una línea de torre, alfil o dama.'
    exercise =
      `Coloca la posición anterior y enumera los jaques del rival después de ${move.san}. Después encuentra por qué ${bestMoveSan} evita la secuencia.`
  } else if (
    recommended?.captured &&
    !actual?.captured &&
    pieceValues[recommended.captured] >= 1 &&
    bestLineMaterialGain >= 0.75
  ) {
    category = 'missed-capture'
    const target = pieceNames[recommended.captured]
    title = `No captura ${thePiece(target)} disponible`
    problem =
      `${bestMoveSan} captura ${aPiece(target)} en ${recommended.to}. Tras las respuestas de la línea principal, el material neto mejora aproximadamente ${bestLineMaterialGain.toFixed(1)} punto(s), mientras ${move.san} deja pasar esa oportunidad.`
    consequence =
      `La captura recomendada cambia la evaluación a tu favor antes de que el rival pueda consolidarse.`
    recommendation =
      'En cada turno revisa primero jaques, capturas de piezas valiosas y amenazas. No descartes una captura solo porque no estaba en tu plan original.'
    exercise =
      `Encuentra ${bestMoveSan} y comprueba si el rival puede recapturar con seguridad. Cuenta la recaptura antes de ejecutar el cambio.`
  } else if (actual?.piece === 'k') {
    category = 'king-safety'
    const plannedPiece = recommended ? pieceNames[recommended.piece] : 'pieza'
    title = `Usas un tiempo moviendo el rey en vez de ${bestMoveSan}`
    problem =
      `${move.san} desplaza al rey desde ${actual.from} hasta ${actual.to}, pero no crea una amenaza ni corrige el problema principal. El plan ${bestMoveSan} usa ${thePiece(plannedPiece)} para mejorar la actividad o contener la posición.`
    consequence =
      responseSan === '—'
        ? `Mover el rey permite al rival elegir su mejor plan sin oposición concreta.`
        : `El rival aprovecha el turno con ${responseSan}, mientras tu ${plannedPiece} continúa sin incorporarse al plan.`
    recommendation =
      'No muevas el rey por comodidad. Muévelo solo si es necesario para seguridad, activación en el final o para protegerse de una amenaza concreta.'
    exercise =
      `Explica la amenaza que detiene ${bestMoveSan}. Si no detiene ninguna, identifica qué pieza activa o qué casilla ocupa.`
  } else if (actual?.piece === 'p' && recommended?.piece !== 'p') {
    category = 'tempo'
    const plannedPiece = recommended ? pieceNames[recommended.piece] : 'pieza'
    title = `El avance de peón llega antes de tiempo`
    problem =
      `${move.san} mueve un peón y consume un tiempo en ${actual.to}, pero deja pendiente la acción más útil: activar o defender ${aPiece(plannedPiece)} con ${bestMoveSan}.`
    consequence =
      responseSan === '—'
        ? `El avance no crea una amenaza forzada.`
        : `El rival responde ${responseSan} antes de que completes ese plan; además, el peón ya no puede retroceder.`
    recommendation =
      'Justifica cada avance de peón: debe luchar por una casilla, bloquear al rival, abrir una línea o crear una amenaza concreta. Si no cumple una de esas tareas, mejora una pieza.'
    exercise =
      `Compara la casilla ${actual.to} con la que ocupa o controla ${thePiece(plannedPiece)} después de ${bestMoveSan}. ¿Cuál respuesta incómoda crea cada movimiento?`
  } else if (actual && recommended && actual.piece === recommended.piece) {
    category = 'tempo'
    const movedPiece = pieceNames[actual.piece]
    title = `${capitalize(thePiece(movedPiece))} iba a otra casilla`
    problem =
      `${move.san} coloca ${thePiece(movedPiece)} en ${actual.to}, pero desde ${recommended.to} trabaja con más efecto. ${bestMoveSan} mejora la actividad o la defensa antes de que el rival se organice.`
    consequence =
      responseSan === '—'
        ? `Después de ${move.san}, el objetivo principal queda sin resolver.`
        : `La respuesta ${responseSan} explota el tiempo perdido o la mala coordinación.`
    recommendation =
      'Cuando tengas dos casillas para la misma pieza, compara qué amenazas crea, qué casillas controla y con qué rapidez puede llegar al punto de ruptura.'
    exercise =
      `Dibuja las casillas controladas por ${thePiece(movedPiece)} en ${actual.to} y en ${recommended.to}. Elige la ubicación que crea más amenazas sin quedar desprotegida.`
  } else if (actual && recommended) {
    category = 'tempo'
    const actualPiece = pieceNames[actual.piece]
    const plannedPiece = pieceNames[recommended.piece]
    title = `Mueve ${thePiece(actualPiece)} y descuida el plan con ${plannedPiece}`
    problem =
      `${move.san} lleva tu ${actualPiece} de ${actual.from} a ${actual.to}. En esta posición, ${bestMoveSan} obtiene más actividad llevando primero ${thePiece(plannedPiece)} a ${recommended.to}.`
    consequence =
      responseSan === '—'
        ? `La diferencia no es material inmediata, sino que permite al rival elegir su siguiente tarea antes que tú.`
        : `El rival usa ${responseSan} para continuar su plan antes de que ${thePiece(plannedPiece)} llegue a la casilla deseada.`
    recommendation =
      `Ordena tus candidatas por tarea: amenaza, defensa, mejora de la pieza más pasiva. Aquí ${bestMoveSan} resuelve una tarea más urgente que ${move.san}.`
    exercise =
      `Sin mover piezas, explica qué tarea cumple ${thePiece(plannedPiece)} en ${recommended.to} y qué objetivo concreto deja de cumplir tu ${actualPiece} en ${actual.to}.`
  } else if (phase === 'opening') {
    category = 'opening'
    title = `${move.san} retrasa el plan de apertura`
    problem =
      `En la apertura, ${move.san} consume un tiempo que la posición necesita para desarrollo, centro o seguridad del rey.`
    consequence =
      responseSan === '—'
        ? `${bestMoveSan} mantiene mejor el ritmo de desarrollo.`
        : `El rival puede contestar ${responseSan}, mientras gana actividad o centraliza antes que tú.`
    recommendation =
      'Completa desarrollo, controla el centro y enroca antes de mover piezas ya desarrolladas sin una razón concreta.'
    exercise =
      `Explica qué pieza desarrolla ${bestMoveSan}, qué casilla controla y qué tarea de la apertura completa.`
  } else if (phase === 'endgame') {
    category = 'endgame'
    title = `${move.san} pierde actividad en el final`
    problem =
      `${move.san} no mejora tu pieza menos activa o permite al rival avanzar primero hacia una casilla decisiva.`
    consequence =
      responseSan === '—'
        ? `${bestMoveSan} conserva mejor la actividad y la coordinación.`
        : `La respuesta ${responseSan} ocupa una casilla importante o empuja al rey y las piezas a una defensa pasiva.`
    recommendation =
      'Activa primero el rey y la pieza peor colocada. Busca casillas de entrada, peones pasados y zugzwang antes de defender de forma pasiva.'
    exercise =
      `Compara ${move.san} con ${bestMoveSan}: identifica qué pieza queda más activa y qué casilla deja de estar disponible al rival.`
  } else if (
    move.verdict === 'inaccuracy' &&
    move.qualityDrop < 0.08 &&
    !opponentReply?.captured &&
    !opponentReply?.san.includes('+') &&
    !opponentReply?.san.includes('#')
  ) {
    category = 'position'
    title = `${move.san} pierde algo de precisión`
    problem =
      `La posición no muestra una refutación inmediata demostrable. ${bestMoveSan} conserva una valoración ligeramente mejor; con la profundidad actual, ${move.san} sigue siendo jugable.`
    consequence =
      responseSan === '—'
        ? 'La diferencia pertenece al plan y a la coordinación, no a material o mate inmediato.'
        : `Una respuesta exigente es ${responseSan}, pero no demuestra por sí sola que la jugada sea mala.`
    recommendation =
      'Revisa si podías mejorar la actividad o prevenir el plan rival. Evita etiquetar esta imprecisión como blunder: aquí conviene estudiar alternativas, no memorizar una única jugada.'
    exercise =
      `Compara ${move.san} con ${bestMoveSan} y enumera una ventaja concreta de cada una.`
  }

  if (move.verdict === 'blunder' && category !== 'mate') {
    title = `Error grave: ${title.charAt(0).toLowerCase()}${title.slice(1)}`
  }

  return {
    title,
    category,
    problem,
    consequence,
    recommendation,
    exercise,
    phase,
    bestMoveSan,
    responseSan,
    bestLineSan,
  }
}
