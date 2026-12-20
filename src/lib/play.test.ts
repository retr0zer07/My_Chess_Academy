import { describe, expect, it } from 'vitest'
import { createGame, gameFromPgn, gameStatus, legalDestinations, playSanMove, playUciMove } from './play'

describe('local game helpers', () => {
  it('finds legal pawn destinations', () => {
    const game = createGame()
    expect(legalDestinations(game, 'e2')).toEqual(['e3', 'e4'])
  })

  it('rejects an illegal user move', () => {
    const game = createGame()
    expect(playSanMove(game, 'e2', 'e5')).toBeUndefined()
    expect(game.fen()).toBe(createGame().fen())
  })

  it('applies UCI engine moves and preserves PGN history', () => {
    const game = createGame()
    const move = playUciMove(game, 'e2e4')
    expect(move?.san).toBe('e4')
    const restored = gameFromPgn(game.pgn())
    expect(restored.history()).toEqual(['e4'])
  })

  it('recognizes a user checkmate status', () => {
    const game = createGame()
    for (const uci of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) {
      playUciMove(game, uci)
    }
    expect(gameStatus(game, false, 'white')).toContain('Ganan las negras')
  })
})
