import { describe, expect, it } from 'vitest'
import { analysisIdForGame } from './analyze'
import { gamesForPlayer, parsePgnGames, pgnPlayers } from './pgn'

const game = (headers: string, moves: string) => `${headers}\n\n${moves}`
const ana = '[Event "Club"]\n[White "Ana"]\n[Black "Luis"]\n[Date "2026.05.02"]'

describe('PGN import', () => {
  it('splits several games and maps results to each player', () => {
    const { games, skipped } = parsePgnGames([
      game(`${ana}\n[Result "1-0"]`, '1. e4 {[%clk 0:10:00]} e5 (1... c5) 2. Nf3 1-0'),
      game('[Event "Club"]\r\n[White "Eva"]\r\n[Black "Ana"]\r\n[Result "1/2-1/2"]', '1. d4 d5 1/2-1/2'),
    ].join('\n\n'))

    expect(skipped).toBe(0)
    expect(games.map(({ white, black }) => [white.result, black.result])).toEqual([
      ['win', 'lose'],
      ['agreed', 'agreed'],
    ])
    expect(pgnPlayers(games)[0]).toBe('Ana')
    expect(gamesForPlayer(games, 'luis')).toHaveLength(1)
  })

  it('gives distinct, stable ids to games with the same players and date', () => {
    const text = [game(ana, '1. e4 e5 *'), game(ana, '1. d4 d5 *')].join('\n\n')
    const ids = parsePgnGames(text).games.map(analysisIdForGame)

    expect(new Set(ids).size).toBe(2)
    expect(parsePgnGames(text).games.map(analysisIdForGame)).toEqual(ids)
  })

  it('shares the cached id of games exported from Chess.com', () => {
    const { games } = parsePgnGames(
      game(`${ana}\n[Link "https://www.chess.com/game/live/12345"]`, '1. e4 e5 *'),
    )
    expect(analysisIdForGame(games[0])).toBe('12345')
  })

  it('infers a missing result only when the board decides it', () => {
    const { games } = parsePgnGames([
      game(ana, '1. f3 e5 2. g4 Qh4# *'),
      game(ana, '1. e4 e5 *'),
    ].join('\n\n'))
    expect(games.map(({ black }) => black.result)).toEqual(['win', 'unfinished'])
  })

  it('skips invalid games and custom starting positions', () => {
    const { games, skipped } = parsePgnGames([
      game(ana, '1. e4 e5 *'),
      game(ana, '1. e4 Ke4 *'),
      game(`${ana}\n[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1"]`, '1... Kd7 2. e4 *'),
    ].join('\n\n'))
    expect(games).toHaveLength(1)
    expect(skipped).toBe(2)
  })
})
