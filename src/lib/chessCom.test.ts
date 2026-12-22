import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChessComGame } from '../types'
import { ChessComApiError, fetchRecentGames } from './chessCom'

function game(index: number): ChessComGame {
  return {
    url: `https://www.chess.com/game/live/${index}`,
    pgn: `[Event "Live Chess"]\n\n1. e4 e5 1-0`,
    fen: '',
    time_control: '600',
    time_class: 'rapid',
    end_time: 1_700_000_000 + index,
    rated: true,
    white: { username: 'example', rating: 1200, result: 'win' },
    black: { username: 'opponent', rating: 1200, result: 'resigned' },
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('fetchRecentGames', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('returns the ten newest games from recent archives', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        jsonResponse({
          archives: [
            'https://api.chess.com/pub/player/example/games/2026/01',
            'https://api.chess.com/pub/player/example/games/2026/02',
          ],
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ games: [game(3), game(2)] }))
      .mockResolvedValueOnce(
        jsonResponse({ games: Array.from({ length: 10 }, (_, index) => game(index + 4)) }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchRecentGames('example', 10)

    expect(result).toHaveLength(10)
    expect(result[0].end_time).toBe(1_700_000_013)
    expect(result.every((item) => item.pgn.length > 0)).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ cache: 'no-store' }),
    )
  })

  it('reads the newest archive first even when the list is not ordered', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        jsonResponse({
          archives: [
            'https://api.chess.com/pub/player/example/games/2026/02',
            'https://api.chess.com/pub/player/example/games/2025/12',
            'https://api.chess.com/pub/player/example/games/2026/03',
          ],
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ games: [game(20)] }))
      .mockResolvedValueOnce(jsonResponse({ games: [game(10)] }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchRecentGames('example', 2)

    expect(fetchMock.mock.calls[1][0]).toContain('/2026/03')
    expect(result.map((item) => item.end_time)).toEqual([
      1_700_000_020,
      1_700_000_010,
    ])
  })

  it('describes a possible CORS failure for network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const request = fetchRecentGames('example')

    await expect(request).rejects.toMatchObject({
      kind: 'network',
      message: expect.stringContaining('CORS'),
    } satisfies Partial<ChessComApiError>)
  })

  it('rejects invalid usernames before making a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchRecentGames('a')).rejects.toMatchObject({
      kind: 'invalid-username',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
