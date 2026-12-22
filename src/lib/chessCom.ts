import type { ChessComGame } from '../types'

const API_ROOT = 'https://api.chess.com/pub/player'
const MAX_ARCHIVES_PER_REQUEST = 12

interface ArchivesResponse {
  archives: string[]
}

interface GamesResponse {
  games: ChessComGame[]
}

export type ChessComErrorKind =
  | 'invalid-username'
  | 'not-found'
  | 'rate-limit'
  | 'network'
  | 'http'
  | 'invalid-response'

export class ChessComApiError extends Error {
  public readonly kind: ChessComErrorKind

  constructor(kind: ChessComErrorKind, message: string) {
    super(message)
    this.name = 'ChessComApiError'
    this.kind = kind
  }
}

function normalizeUsername(username: string): string {
  const normalized = username.trim()
  if (!/^[a-z0-9_-]{3,40}$/i.test(normalized)) {
    throw new ChessComApiError(
      'invalid-username',
      'Escribe un nombre de usuario de Chess.com válido (3-40 letras, números, guiones o guiones bajos).',
    )
  }
  return normalized
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ChessComApiError(
      'network',
      'No se pudo conectar con Chess.com. Puede ser un fallo de red o una restricción CORS del navegador; en ese caso necesitas un pequeño proxy o backend.',
    )
  }

  if (response.status === 404) {
    throw new ChessComApiError(
      'not-found',
      'No encontramos ese usuario en Chess.com. Revisa el nombre y vuelve a intentarlo.',
    )
  }
  if (response.status === 429) {
    throw new ChessComApiError(
      'rate-limit',
      'Chess.com limitó temporalmente las solicitudes. Espera unos segundos antes de reintentar.',
    )
  }
  if (!response.ok) {
    throw new ChessComApiError(
      'http',
      `Chess.com respondió con el estado ${response.status}. Inténtalo de nuevo más tarde.`,
    )
  }

  try {
    return (await response.json()) as T
  } catch {
    throw new ChessComApiError(
      'invalid-response',
      'Chess.com devolvió una respuesta que no se pudo interpretar.',
    )
  }
}

function isArchivesResponse(value: ArchivesResponse): boolean {
  return (
    Array.isArray(value?.archives) &&
    value.archives.every((archive) => typeof archive === 'string')
  )
}

function isGamesResponse(value: GamesResponse): boolean {
  return (
    Array.isArray(value?.games) &&
    value.games.every(
      (game) =>
        typeof game?.url === 'string' &&
        typeof game?.pgn === 'string' &&
        typeof game?.white?.username === 'string' &&
        typeof game?.black?.username === 'string',
    )
  )
}

export async function fetchRecentGames(
  rawUsername: string,
  limit = 10,
  signal?: AbortSignal,
): Promise<ChessComGame[]> {
  const username = normalizeUsername(rawUsername)
  const requestedLimit = Math.min(Math.max(Math.floor(limit), 1), 10)
  const archivesResponse = await fetchJson<ArchivesResponse>(
    `${API_ROOT}/${encodeURIComponent(username)}/games/archives`,
    signal,
  )
  if (!isArchivesResponse(archivesResponse)) {
    throw new ChessComApiError(
      'invalid-response',
      'Chess.com no devolvió una lista válida de archivos mensuales.',
    )
  }

  const collected: ChessComGame[] = []
  const archives = [...archivesResponse.archives]
    .sort((left, right) => right.localeCompare(left))
    .slice(0, MAX_ARCHIVES_PER_REQUEST)

  for (const archive of archives) {
    const gamesResponse = await fetchJson<GamesResponse>(archive, signal)
    if (!isGamesResponse(gamesResponse)) {
      throw new ChessComApiError(
        'invalid-response',
        'Chess.com no devolvió una lista válida de partidas.',
      )
    }
    collected.push(
      ...gamesResponse.games.filter((game) => game.pgn.trim().length > 0),
    )
    if (collected.length >= requestedLimit) break
  }

  return collected
    .sort((a, b) => b.end_time - a.end_time)
    .slice(0, requestedLimit)
}
