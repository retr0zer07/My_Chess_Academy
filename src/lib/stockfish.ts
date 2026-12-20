export interface PositionEvaluation {
  score: number
  scoreType: 'cp' | 'mate'
  mate: number | null
  bestMove: string
  depth: number
  pv: string
  multipv: number
  alternatives: PositionEvaluationLine[]
}

export interface PositionEvaluationLine {
  move: string
  score: number
  scoreType: 'cp' | 'mate'
  mate: number | null
  depth: number
  pv: string
  multipv: number
}

type WorkerMessage = string | { data?: string }

function mateToCentipawns(mate: number): number {
  const direction = Math.sign(mate)
  return direction * (100_000 - Math.abs(mate) * 100)
}

export function parseInfoLine(
  line: string,
): Omit<PositionEvaluation, 'bestMove'> | undefined {
  const depth = line.match(/\bdepth (\d+)/)
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/)
  if (!depth || !scoreMatch) return undefined

  const pvMatch = line.match(/\bpv (.+)$/)
  const rawScore = Number(scoreMatch[2])
  const pv = pvMatch?.[1] ?? ''
  return {
    depth: Number(depth[1]),
    score: scoreMatch[1] === 'mate' ? mateToCentipawns(rawScore) : rawScore,
    scoreType: scoreMatch[1] as 'cp' | 'mate',
    mate: scoreMatch[1] === 'mate' ? rawScore : null,
    pv,
    multipv: Number(line.match(/\bmultipv (\d+)/)?.[1] ?? 1),
    alternatives: [{
      move: pv.split(/\s+/)[0] ?? '',
      score: scoreMatch[1] === 'mate' ? mateToCentipawns(rawScore) : rawScore,
      scoreType: scoreMatch[1] as 'cp' | 'mate',
      mate: scoreMatch[1] === 'mate' ? rawScore : null,
      depth: Number(depth[1]),
      pv,
      multipv: Number(line.match(/\bmultipv (\d+)/)?.[1] ?? 1),
    }],
  }
}

export class StockfishClient {
  private worker: Worker | undefined
  private readyPromise: Promise<void> | undefined
  private pending:
    | {
        resolve: (evaluation: PositionEvaluation) => void
        reject: (error: Error) => void
        best: Map<number, PositionEvaluationLine>
        timer: ReturnType<typeof setTimeout>
      }
    | undefined

  private createWorker(): Worker {
    const url = `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`
    return new Worker(url)
  }

  async initialize(): Promise<void> {
    if (this.readyPromise) return this.readyPromise

    this.readyPromise = new Promise((resolve, reject) => {
      try {
        this.worker = this.createWorker()
      } catch {
        reject(new Error('El navegador no pudo crear el Web Worker de Stockfish.'))
        return
      }

      const timeout = setTimeout(() => {
        reject(new Error('Stockfish no terminó de cargarse. Comprueba que el archivo WASM se pueda descargar.'))
      }, 30_000)

      this.worker.addEventListener('error', () => {
        clearTimeout(timeout)
        reject(new Error('No se pudo cargar Stockfish. Revisa el servidor y los archivos WASM.'))
      })
      this.worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
        const line = typeof event.data === 'string' ? event.data : event.data?.data
        if (typeof line !== 'string') return
        if (line === 'uciok') {
          this.worker?.postMessage('setoption name Hash value 16')
          this.worker?.postMessage('isready')
          return
        }
        if (line === 'readyok') {
          clearTimeout(timeout)
          resolve()
          return
        }
        if (!this.pending) return
        const parsed = parseInfoLine(line)
        if (parsed) {
          const line = parsed.alternatives[0]
          this.pending.best.set(line.multipv, line)
        }
        const bestMove = line.match(/^bestmove (\S+)/)?.[1]
        if (bestMove) {
          clearTimeout(this.pending.timer)
          const pending = this.pending
          this.pending = undefined
          if (pending.best.size > 0) {
            const alternatives = [...pending.best.values()]
              .sort((left, right) => left.multipv - right.multipv)
            const primary = alternatives[0]
            pending.resolve({
              ...primary,
              bestMove,
              alternatives,
              multipv: primary.multipv,
              pv: primary.pv,
            })
          } else {
            pending.reject(new Error('Stockfish no devolvió una evaluación válida.'))
          }
        }
      })
      this.worker.postMessage('uci')
    })

    return this.readyPromise
  }

  async evaluate(
    fen: string,
    depth = 9,
    signal?: AbortSignal,
    options?: { multipv?: number; searchMoves?: string[] },
  ): Promise<PositionEvaluation> {
    await this.initialize()
    if (signal?.aborted) throw new DOMException('Análisis cancelado.', 'AbortError')

    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Stockfish no está disponible.'))
        return
      }

      const abort = () => {
        this.worker?.postMessage('stop')
        this.terminate()
        reject(new DOMException('Análisis cancelado.', 'AbortError'))
      }
      signal?.addEventListener('abort', abort, { once: true })

      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', abort)
        this.terminate()
        reject(new Error('Stockfish tardó demasiado en evaluar una posición.'))
      }, 45_000)

      this.pending = {
        resolve: (evaluation) => {
          signal?.removeEventListener('abort', abort)
          resolve(evaluation)
        },
        reject: (error) => {
          signal?.removeEventListener('abort', abort)
          reject(error)
        },
        best: new Map(),
        timer,
      }
      const multipv = Math.max(1, Math.min(options?.multipv ?? 1, 5))
      this.worker.postMessage(`setoption name MultiPV value ${multipv}`)
      this.worker.postMessage(`position fen ${fen}`)
      const searchMoves = options?.searchMoves?.length
        ? ` searchmoves ${options.searchMoves.join(' ')}`
        : ''
      this.worker.postMessage(`go depth ${depth}${searchMoves}`)
    })
  }

  terminate(): void {
    if (this.pending) {
      clearTimeout(this.pending.timer)
      this.pending.reject(new DOMException('El motor se detuvo.', 'AbortError'))
      this.pending = undefined
    }
    this.worker?.terminate()
    this.worker = undefined
    this.readyPromise = undefined
  }
}
