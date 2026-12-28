import { Chess, DEFAULT_POSITION } from 'chess.js'
import type { ChessComGame } from '../types'

export const MAX_PGN_GAMES = 10

export interface PgnImportResult {
  games: ChessComGame[]
  skipped: number
  total: number
}

function known(value: string | undefined): string {
  const text = value?.trim() ?? ''
  return /^[?.\-*]*$/.test(text) ? '' : text
}

function hashText(text: string): string {
  let first = 0xdeadbeef
  let second = 0x41c6ce57
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    first = Math.imul(first ^ code, 2654435761)
    second = Math.imul(second ^ code, 1597334677)
  }
  return (first >>> 0).toString(36) + (second >>> 0).toString(36)
}

function endTime(headers: Record<string, string>): number {
  const date = known(headers.UTCDate) || known(headers.EndDate) || known(headers.Date)
  const time = known(headers.UTCTime) || known(headers.EndTime)
  const clock = time.match(/^\d{2}:\d{2}:\d{2}/)?.[0] ?? '12:00:00'
  const parsed = /^\d{4}\.\d{2}\.\d{2}$/.test(date)
    ? Date.parse(`${date.replaceAll('.', '-')}T${clock}Z`)
    : NaN
  return Math.floor((Number.isNaN(parsed) ? Date.now() : parsed) / 1000)
}

function playerResults(chess: Chess, result: string): [string, string] {
  if (result === '1-0') return ['win', 'lose']
  if (result === '0-1') return ['lose', 'win']
  if (result === '1/2-1/2') return ['agreed', 'agreed']
  if (chess.isCheckmate()) return chess.turn() === 'b' ? ['win', 'lose'] : ['lose', 'win']
  if (chess.isDraw()) return ['agreed', 'agreed']
  return ['unfinished', 'unfinished']
}

function gameFromText(pgn: string): ChessComGame | undefined {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return undefined
  }
  const headers = chess.getHeaders()
  const moves = chess.history()
  // The review pairs moves assuming White starts from the standard position.
  if (moves.length === 0 || (headers.FEN && headers.FEN !== DEFAULT_POSITION)) return undefined

  const white = known(headers.White) || 'Blancas'
  const black = known(headers.Black) || 'Negras'
  const [whiteResult, blackResult] = playerResults(chess, headers.Result)
  const link = [headers.Link, headers.Site].find((value) => /^https?:\/\//.test(value ?? '')) ?? ''
  const isChessComGame = /^https:\/\/(www\.)?chess\.com\/.*\d+$/.test(link)

  return {
    id: isChessComGame
      ? undefined
      : `pgn-${hashText([white, black, headers.Date, link, ...moves].join('|'))}`,
    url: link,
    pgn,
    fen: chess.fen(),
    time_control: known(headers.TimeControl),
    time_class: 'PGN',
    end_time: endTime(headers),
    rated: false,
    white: { username: white, rating: Number(headers.WhiteElo) || 0, result: whiteResult },
    black: { username: black, rating: Number(headers.BlackElo) || 0, result: blackResult },
  }
}

export function parsePgnGames(text: string, limit = MAX_PGN_GAMES): PgnImportResult {
  const chunks = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split(/\n(?=\[Event\s)/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
  const selected = chunks.slice(0, limit)
  const games = selected
    .map(gameFromText)
    .filter((game): game is ChessComGame => game !== undefined)
  return { games, skipped: selected.length - games.length, total: chunks.length }
}

export function pgnPlayers(games: ChessComGame[]): string[] {
  const counts = new Map<string, number>()
  for (const { white, black } of games) {
    for (const { username } of [white, black]) {
      counts.set(username, (counts.get(username) ?? 0) + 1)
    }
  }
  return [...counts].sort((left, right) => right[1] - left[1]).map(([name]) => name)
}

export function gamesForPlayer(games: ChessComGame[], player: string): ChessComGame[] {
  const name = player.toLocaleLowerCase()
  return games.filter(({ white, black }) =>
    [white, black].some(({ username }) => username.toLocaleLowerCase() === name),
  )
}
