import { useEffect, useRef, useState, type FormEvent } from 'react'
import { analyzeGame, analysisIdForGame } from './lib/analyze'
import { fetchRecentGames } from './lib/chessCom'
import { createSnapshot } from './lib/progress'
import { StockfishClient } from './lib/stockfish'
import GameReview from './components/GameReview'
import HeroDemo from './components/HeroDemo'
import HomePanel from './components/HomePanel'
import { Icon, LogoMark } from './components/Icons'
import PgnImport from './components/PgnImport'
import PlayerInsights from './components/PlayerInsights'
import TrainingPlan from './components/TrainingPlan'
import PlayBoard from './components/PlayBoard'
import TrainingSession from './components/TrainingSession'
import ProgressDashboard from './components/ProgressDashboard'
import {
  clearAnalysisCache,
  countCachedAnalyses,
  getCachedAnalysis,
  getRecentAnalyses,
  saveAnalysis,
  saveProgressSnapshot,
} from './lib/storage'
import type {
  AnalysisProgress,
  ChessComGame,
  GameAnalysis,
  MoveAssessment,
  PlayerSummary,
} from './types'

const INITIAL_PROGRESS: AnalysisProgress = {
  completedGames: 0,
  totalGames: 0,
  currentGame: 0,
  currentPosition: 0,
  totalPositions: 0,
  opponent: '',
  phase: 'loading',
}

const verdictLabels: Record<MoveAssessment['verdict'], string> = {
  excellent: 'Excelente',
  good: 'Buena',
  inaccuracy: 'Imprecisión',
  mistake: 'Error',
  blunder: 'Grave',
}

type DashboardSection = 'summary' | 'patterns' | 'games' | 'plan'
type AppMode = 'analysis' | 'play' | 'training' | 'progress'
type Theme = 'light' | 'dark'

function getInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem('my-chess-academy:theme')
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // The system preference remains a safe fallback if storage is unavailable.
  }
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </svg>
  )
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp * 1000))
}

function formatTimeControl(timeClass: string, control: string): string {
  const normalized = timeClass.replace('_', ' ')
  if (!control) return normalized
  const base = control.split('+')[0]
  const seconds = Number(base)
  if (!Number.isNaN(seconds)) {
    const minutes = Math.round(seconds / 60)
    return `${minutes} min · ${normalized}`
  }
  return `${control} · ${normalized}`
}

function playerFor(
  analysis: GameAnalysis,
  username: string,
): PlayerSummary {
  const normalized = username.toLocaleLowerCase()
  return analysis.white.username.toLocaleLowerCase() === normalized
    ? analysis.white
    : analysis.black
}

function resultTone(result: string): string {
  if (result === 'win') return 'Victoria'
  if (result === 'unfinished') return 'Sin resultado'
  if (['agreed', 'repetition', 'stalemate', 'insufficient', '50move'].includes(result)) {
    return 'Tablas'
  }
  return 'Derrota'
}

function ResultCard({
  analysis,
  username,
  onReview,
}: {
  analysis: GameAnalysis
  username: string
  onReview: (analysis: GameAnalysis, ply?: number) => void
}) {
  const player = playerFor(analysis, username)
  const playerColor =
    analysis.white.username.toLocaleLowerCase() === username.toLocaleLowerCase()
      ? 'white'
      : 'black'
  const reviewedMoves = analysis.moves
    .filter(
      (move) =>
        move.color === playerColor &&
        ['inaccuracy', 'mistake', 'blunder'].includes(move.verdict),
    )
    .sort((left, right) => right.centipawnLoss - left.centipawnLoss)
    .slice(0, 5)
  const criticalMoves = analysis.moves
    .filter(
      (move) =>
        move.color === playerColor &&
        ['mistake', 'blunder'].includes(move.verdict),
    )
    .sort((left, right) => right.centipawnLoss - left.centipawnLoss)

  return (
    <article className="result-card">
      <div className="result-card__top">
        <div>
          <span className={`result-badge result-badge--${player.result}`}>
            {resultTone(player.result)}
          </span>
          <h3>
            <button type="button" className="game-title-button" onClick={() => onReview(analysis)}>
              {analysis.white.username} <span>vs</span> {analysis.black.username}
            </button>
          </h3>
          <p>
            {formatDate(analysis.endTime)} ·{' '}
            {formatTimeControl(analysis.timeClass, analysis.timeControl)}
          </p>
        </div>
        {/^https?:\/\//.test(analysis.gameUrl) && (
          <a
            className="external-link"
            href={analysis.gameUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Ver partida original"
          >
            <Icon name="external" />
          </a>
        )}
      </div>

      <div className="score-row">
        <div className="accuracy">
          <span>{player.accuracy}%</span>
          <small>Precisión</small>
        </div>
        <div className="metric-grid">
          <div>
            <strong>{player.averageCentipawnLoss}</strong>
            <span>Pérdida media</span>
          </div>
          <div>
            <strong className="metric--blunder">{player.blunders}</strong>
            <span>Graves</span>
          </div>
          <div>
            <strong className="metric--mistake">{player.mistakes}</strong>
            <span>Errores</span>
          </div>
        </div>
      </div>

      {criticalMoves.length > 0 && (
        <div className="critical-errors">
          <span>Errores que debes revisar</span>
          <div>
            {criticalMoves.slice(0, 6).map((move) => (
              <button
                key={move.ply}
                type="button"
                className={`critical-error critical-error--${move.verdict}`}
                onClick={() => onReview(analysis, move.ply)}
                aria-label={`Revisar ${move.verdict === 'blunder' ? 'error grave' : 'error'} ${move.moveNumber}: ${move.san}`}
              >
                <strong>
                  {move.verdict === 'blunder' ? '??' : '?'}{' '}
                  {move.moveNumber}{move.color === 'black' ? '…' : '.'} {move.san}
                </strong>
                <span>-{(move.centipawnLoss / 100).toFixed(1)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <button className="open-review-button" type="button" onClick={() => onReview(analysis)}>
        Abrir revisión guiada <span>→</span>
      </button>

      <details className="move-details">
        <summary>
          Revisar momentos clave
          <span>{reviewedMoves.length || 'Sin errores destacados'}</span>
        </summary>
        {reviewedMoves.length > 0 ? (
          <ol className="moves-list">
            {reviewedMoves.map((move) => (
              <li key={move.ply}>
                <div>
                  <strong>
                    {move.moveNumber}
                    {move.color === 'black' ? '…' : '.'} {move.san}
                  </strong>
                  <span className={`verdict verdict--${move.verdict}`}>
                    {verdictLabels[move.verdict]}
                  </span>
                </div>
                <p>
                  Mejora sugerida: <code>{move.bestMove}</code> · pérdida de{' '}
                  <strong>{(move.centipawnLoss / 100).toFixed(1)}</strong>{' '}
                  peones
                </p>
                <button
                  className="review-move-button"
                  type="button"
                  onClick={() => onReview(analysis, move.ply)}
                >
                  Ver explicación y tablero
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="no-moves">Stockfish no detectó imprecisiones importantes.</p>
        )}
      </details>
    </article>
  )
}

function getInitialCacheCount(): number {
  try {
    return countCachedAnalyses()
  } catch {
    return 0
  }
}

const LAST_USER_KEY = 'my-chess-academy:last-user'
// Kept apart because a name from an imported PGN may belong to someone else on Chess.com.
const CHESS_COM_USER_KEY = 'my-chess-academy:chess-com-user'

function readStoredUser(key: string): string {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function storeUser(key: string, user: string): void {
  try {
    localStorage.setItem(key, user)
  } catch {
    // The analysis still works when the browser blocks local storage.
  }
}

function restoreResults(username: string): GameAnalysis[] {
  try {
    return getRecentAnalyses(username)
  } catch {
    return []
  }
}

export default function App() {
  const [username, setUsername] = useState(() => readStoredUser(CHESS_COM_USER_KEY))
  const [analyzedUser, setAnalyzedUser] = useState(() => readStoredUser(LAST_USER_KEY))
  const [results, setResults] = useState<GameAnalysis[]>(() => restoreResults(analyzedUser))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<AnalysisProgress>(INITIAL_PROGRESS)
  const [cacheCount, setCacheCount] = useState(getInitialCacheCount)
  const [review, setReview] = useState<{ analysis: GameAnalysis; ply?: number } | null>(null)
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>('summary')
  const [appMode, setAppMode] = useState<AppMode>('analysis')
  const [playOpened, setPlayOpened] = useState(false)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [progressRefresh, setProgressRefresh] = useState(0)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem('my-chess-academy:theme', theme)
    } catch {
      // The visible theme still works when the browser blocks local storage.
    }
  }, [theme])

  const overallProgress =
    progress.totalGames === 0
      ? 3
      : Math.min(
          100,
          ((progress.completedGames +
            (progress.totalPositions
              ? progress.currentPosition / progress.totalPositions
              : 0)) /
            progress.totalGames) *
            100,
        )

  async function runAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const player = username.trim()
    if (!player || running) return
    await analyzeGames(player, async (signal) => {
      const games = await fetchRecentGames(player, 10, signal)
      if (games.length > 0) storeUser(CHESS_COM_USER_KEY, player)
      return games
    })
  }

  async function analyzeGames(
    player: string,
    loadGames: (signal: AbortSignal) => Promise<ChessComGame[]>,
  ) {
    if (running) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setRunning(true)
    setDashboardSection('summary')
    setError('')
    setNotice('')
    setProgress({ ...INITIAL_PROGRESS })

    const client = new StockfishClient()
    try {
      const games = await loadGames(controller.signal)
      if (games.length === 0) {
        throw new Error('Este usuario aún no tiene partidas públicas archivadas.')
      }

      if (player.toLocaleLowerCase() !== analyzedUser.toLocaleLowerCase()) setResults([])
      setAnalyzedUser(player)
      storeUser(LAST_USER_KEY, player)

      const newResults: GameAnalysis[] = []
      setProgress((current) => ({
        ...current,
        totalGames: games.length,
        phase: 'restoring-cache',
      }))

      for (let index = 0; index < games.length; index += 1) {
        if (controller.signal.aborted) throw new DOMException('Análisis cancelado.', 'AbortError')

        const game = games[index]
        const opponent =
          game.white.username.toLocaleLowerCase() === player.toLocaleLowerCase()
            ? game.black.username
            : game.white.username
        let cached: GameAnalysis | undefined
        try {
          cached = getCachedAnalysis(analysisIdForGame(game))
        } catch {
          setNotice('No se pudo leer la caché local. El análisis continuará sin reutilizar resultados.')
        }

        let analysis: GameAnalysis
        if (cached) {
          analysis = cached
          setNotice('Se reutilizaron resultados guardados; solo se calculó lo necesario.')
        } else {
          setProgress({
            completedGames: index,
            totalGames: games.length,
            currentGame: index + 1,
            currentPosition: 0,
            totalPositions: 0,
            opponent,
            phase: 'analyzing',
          })
          analysis = await analyzeGame(
            game,
            client,
            ({ position, total }) => {
              setProgress({
                completedGames: index,
                totalGames: games.length,
                currentGame: index + 1,
                currentPosition: position,
                totalPositions: total,
                opponent,
                phase: 'analyzing',
              })
            },
            controller.signal,
          )
          try {
            saveAnalysis(analysis)
          } catch {
            setNotice(
              'El navegador no permitió guardar los resultados. Revisa el espacio o los permisos de almacenamiento.',
            )
          }
        }

        newResults.push(analysis)
        setResults([...newResults])
        setProgress((current) => ({
          ...current,
          completedGames: index + 1,
          currentPosition: 0,
          totalPositions: 0,
          opponent,
        }))
      }

      setCacheCount(getInitialCacheCount())
      setProgress((current) => ({ ...current, phase: 'complete' }))
      try {
        saveProgressSnapshot(createSnapshot(player, newResults))
        setProgressRefresh((value) => value + 1)
      } catch {
        setNotice('El análisis terminó, pero el navegador no pudo guardar su punto de progreso.')
      }
      requestAnimationFrame(() =>
        document.getElementById('analysis-dashboard')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        }),
      )
    } catch (caught) {
      if (!(caught instanceof DOMException && caught.name === 'AbortError')) {
        setError(caught instanceof Error ? caught.message : 'Ocurrió un error inesperado.')
      }
    } finally {
      client.terminate()
      setRunning(false)
      if (abortRef.current === controller) abortRef.current = null
    }
  }

  function clearCache() {
    try {
      clearAnalysisCache()
      setCacheCount(0)
      setNotice('Se borró la caché de análisis de este navegador.')
    } catch {
      setError('No se pudo borrar la caché local del navegador.')
    }
  }

  function openPlay() {
    setPlayOpened(true)
    setAppMode('play')
  }

  function selectDashboardSection(section: DashboardSection) {
    setDashboardSection(section)
    requestAnimationFrame(() =>
      document.getElementById('analysis-dashboard')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      }),
    )
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#" aria-label="My Chess Academy, inicio">
          <span className="brand-mark"><LogoMark /></span>
          <span>My Chess <b>Academy</b></span>
        </a>
        <nav className="main-nav" aria-label="Secciones principales">
          <button
            type="button"
            className={appMode === 'analysis' ? 'active' : ''}
            onClick={() => setAppMode('analysis')}
          >
            Analizar
          </button>
          <button
            type="button"
            className={appMode === 'play' ? 'active' : ''}
            onClick={openPlay}
          >
            Jugar
          </button>
          <button
            type="button"
            className={appMode === 'training' ? 'active' : ''}
            onClick={() => setAppMode('training')}
          >
            Entrenar
          </button>
          <button
            type="button"
            className={appMode === 'progress' ? 'active' : ''}
            onClick={() => setAppMode('progress')}
          >
            Progreso
          </button>
        </nav>
        <div className="header-meta">
          <span className="status-dot" />
          Motor local · Stockfish 19
        </div>
        <button
          className="theme-toggle"
          type="button"
          onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
          aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
          title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        >
          <span><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></span>
          <b>{theme === 'dark' ? 'Claro' : 'Oscuro'}</b>
        </button>
      </header>

      <main>
        {playOpened && (
          <div hidden={appMode !== 'play'}>
            <PlayBoard />
          </div>
        )}
        {appMode === 'play' ? null : appMode === 'training' ? (
          results.length > 0 ? (
            <TrainingSession games={results} username={analyzedUser} />
          ) : (
            <section className="training-empty training-empty--intro">
              <span className="training-empty__icon"><LogoMark /></span>
              <span className="eyebrow">ENTRENAMIENTO PERSONALIZADO</span>
              <h2>Primero necesitamos tus partidas.</h2>
              <p>Analiza al menos un usuario para crear ejercicios desde posiciones reales y sus errores.</p>
              <button type="button" onClick={() => setAppMode('analysis')}>Ir a Analizar →</button>
            </section>
          )
        ) : appMode === 'progress' ? (
          <ProgressDashboard username={analyzedUser} refreshKey={progressRefresh} />
        ) : (
          <>
        {results.length > 0 && (
          <HomePanel
            games={results}
            username={analyzedUser}
            onTrain={() => setAppMode('training')}
            onPlay={openPlay}
            onOpenSummary={() => selectDashboardSection('summary')}
            onOpenPlan={() => selectDashboardSection('plan')}
          />
        )}
        <section className={results.length > 0 ? 'hero hero--compact' : 'hero hero--demo'}>
          <div className="hero__copy">
          {results.length > 0 ? (
            <h2>Analiza tus partidas más recientes</h2>
          ) : (
            <>
              <div className="eyebrow"><span /> ENTRENAMIENTO INTELIGENTE</div>
              <h1>Descubre dónde<br /><em>ganar tu próxima partida.</em></h1>
              <p className="hero__lead">
                Conecta tus partidas públicas de Chess.com y deja que Stockfish
                encuentre tus patrones, errores y mejores oportunidades.
              </p>
            </>
          )}

          <form className="search-form" onSubmit={runAnalysis}>
            <label htmlFor="username">Usuario de Chess.com</label>
            <div className="search-control">
              <span><SearchIcon /></span>
              <input
                id="username"
                name="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Escribe tu usuario, ej. hikaru"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={running}
              />
              {running ? (
                <button type="button" className="cancel-button" onClick={() => abortRef.current?.abort()}>
                  Cancelar
                </button>
              ) : (
                <button type="submit">Analizar partidas <span>→</span></button>
              )}
            </div>
            <div className="form-footnote">
              <span>Analiza hasta 10 partidas recientes</span>
              <span>Sin cuentas · Sin servidor propio</span>
            </div>
          </form>

          <PgnImport
            preferredPlayer={username || analyzedUser}
            disabled={running}
            onImport={(games, player) => void analyzeGames(player, async () => games)}
          />

          <div className="privacy-note">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <div>
              <strong>Tu privacidad, primero.</strong>
              <span> El motor se ejecuta aquí y los resultados solo viven en tu navegador.</span>
            </div>
          </div>
          </div>
          {results.length === 0 && <HeroDemo />}
        </section>

        {(error || notice) && (
          <div className={error ? 'message message--error' : 'message'} role={error ? 'alert' : 'status'}>
            <strong>{error ? 'No pudimos continuar' : 'Información'}</strong>
            <p>{error || notice}</p>
          </div>
        )}

        {(running || progress.phase === 'complete') && (
          <section className="progress-section" aria-live="polite">
            <div className="section-heading progress-heading">
              <div>
                <span className="step-number">01</span>
                <div>
                  <h2>{running ? 'Analizando tus partidas' : 'Análisis completado'}</h2>
                  <p>
                    {progress.phase === 'loading'
                      ? 'Cargando tus partidas…'
                      : progress.phase === 'restoring-cache'
                        ? 'Buscando resultados guardados…'
                        : running
                          ? `Partida ${progress.currentGame || 1} de ${progress.totalGames || 10} · ${progress.opponent || 'Preparando motor'}`
                          : `${results.length} ${results.length === 1 ? 'partida lista' : 'partidas listas'} para revisar.`}
                  </p>
                </div>
              </div>
              <strong>{Math.round(overallProgress)}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={Math.round(overallProgress)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${overallProgress}%` }} />
            </div>
            <div className="progress-detail">
              <span>
                {running && progress.phase === 'analyzing'
                  ? `Posición ${progress.currentPosition} de ${progress.totalPositions} · Stockfish profundiza en el tablero`
                  : 'Los análisis nuevos se guardan automáticamente'}
              </span>
              <span>Stockfish 19 Lite · profundidad 12 · MultiPV 3 + jugada directa</span>
            </div>
          </section>
        )}

        {results.length > 0 && (
          <section className="results-section" id="analysis-dashboard">
            <div className="dashboard-topbar">
              <div>
                <span className="dashboard-user-mark">{analyzedUser.slice(0, 1).toUpperCase()}</span>
                <div>
                  <strong>{analyzedUser}</strong>
                  <span>{results.length} {results.length === 1 ? 'partida analizada' : 'partidas analizadas'}</span>
                </div>
              </div>
              <nav className="dashboard-tabs" aria-label="Secciones del análisis">
                <button
                  type="button"
                  className={dashboardSection === 'summary' ? 'active' : ''}
                  onClick={() => selectDashboardSection('summary')}
                >
                  <span>01</span> Resumen
                </button>
                <button
                  type="button"
                  className={dashboardSection === 'patterns' ? 'active' : ''}
                  onClick={() => selectDashboardSection('patterns')}
                >
                  <span>02</span> Patrones
                  <b>{results.reduce((total, game) => total + game.moves.filter((move) =>
                    move.color === (game.white.username.toLowerCase() === analyzedUser.toLowerCase() ? 'white' : 'black') &&
                    ['mistake', 'blunder'].includes(move.verdict),
                  ).length, 0)}</b>
                </button>
                <button
                  type="button"
                  className={dashboardSection === 'games' ? 'active' : ''}
                  onClick={() => selectDashboardSection('games')}
                >
                  <span>03</span> Partidas
                  <b>{results.length}</b>
                </button>
                <button
                  type="button"
                  className={dashboardSection === 'plan' ? 'active' : ''}
                  onClick={() => selectDashboardSection('plan')}
                >
                  <span>04</span> Plan semanal
                </button>
              </nav>
              <div className="cache-summary dashboard-cache">
                <span>{cacheCount} en caché</span>
                {cacheCount > 0 && (
                  <button type="button" onClick={clearCache}>Borrar</button>
                )}
              </div>
            </div>

            {['summary', 'patterns'].includes(dashboardSection) && (
            <PlayerInsights
              games={results}
              username={analyzedUser}
              onReview={(analysis, ply) => setReview({ analysis, ply })}
              section={dashboardSection === 'patterns' ? 'patterns' : 'summary'}
            />
            )}

            {dashboardSection === 'plan' && (
              <TrainingPlan
                games={results}
                username={analyzedUser}
                onReview={(analysis, ply) => setReview({ analysis, ply })}
              />
            )}

            {dashboardSection === 'games' && (
              <div className="games-panel">
                <div className="section-heading">
                  <span className="step-number">03</span>
                  <div>
                    <h2>Tus partidas analizadas</h2>
                    <p>Abre una partida o salta directamente a un error señalado.</p>
                  </div>
                </div>
                <div className="results-grid">
                  {results.map((analysis) => (
                    <ResultCard
                      key={analysis.id}
                      analysis={analysis}
                      username={analyzedUser}
                      onReview={(selectedAnalysis, ply) => setReview({ analysis: selectedAnalysis, ply })}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <section className="how-it-works">
          <div>
            <span>01</span>
            <h3>Consulta pública</h3>
            <p>Leemos solo partidas disponibles en el archivo público de Chess.com.</p>
          </div>
          <div>
            <span>02</span>
            <h3>Motor en tu navegador</h3>
            <p>Stockfish trabaja en un Web Worker para que la interfaz siga fluida.</p>
          </div>
          <div>
            <span>03</span>
            <h3>Mejora con datos</h3>
            <p>Identifica errores concretos y reutiliza el análisis guardado localmente.</p>
          </div>
        </section>
          </>
        )}
      </main>

      <footer>
        <span>My Chess Academy</span>
        <p>Aplicación independiente. No está afiliada a Chess.com. Stockfish se publica bajo GPL-3.0.</p>
        <a href="https://www.chess.com" target="_blank" rel="noreferrer">Chess.com <Icon name="external" /></a>
      </footer>

      {review && (
        <GameReview
          analysis={review.analysis}
          username={analyzedUser}
          initialPly={review.ply}
          onClose={() => setReview(null)}
        />
      )}
    </div>
  )
}
