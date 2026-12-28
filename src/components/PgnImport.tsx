import { useMemo, useState } from 'react'
import { gamesForPlayer, MAX_PGN_GAMES, parsePgnGames, pgnPlayers } from '../lib/pgn'
import type { ChessComGame } from '../types'

export default function PgnImport({
  preferredPlayer,
  disabled,
  onImport,
}: {
  preferredPlayer: string
  disabled: boolean
  onImport: (games: ChessComGame[], player: string) => void
}) {
  const [text, setText] = useState('')
  const [choice, setChoice] = useState('')
  const [fileError, setFileError] = useState('')
  const { games, skipped, total } = useMemo(() => parsePgnGames(text), [text])
  const players = useMemo(() => pgnPlayers(games), [games])
  const preferred = preferredPlayer.trim().toLocaleLowerCase()
  const player =
    players.find((name) => name === choice) ??
    players.find((name) => name.toLocaleLowerCase() === preferred) ??
    players[0]
  const selectedGames = player ? gamesForPlayer(games, player) : []

  async function readFile(file: File | undefined) {
    if (!file) return
    try {
      setText(await file.text())
      setFileError('')
    } catch {
      setFileError('No se pudo leer el archivo. Prueba a pegar su contenido.')
    }
  }

  return (
    <details className="pgn-import">
      <summary>¿Tienes un PGN? Impórtalo</summary>
      <div className="pgn-import__body">
        <label htmlFor="pgn-text">Pega una o varias partidas</label>
        <textarea
          id="pgn-text"
          rows={5}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={'[White "Ana"]\n[Black "Luis"]\n\n1. e4 e5 2. Nf3 …'}
          spellCheck={false}
          disabled={disabled}
        />
        <label htmlFor="pgn-file">O elige un archivo .pgn</label>
        <input
          id="pgn-file"
          type="file"
          accept=".pgn,.txt"
          disabled={disabled}
          onChange={(event) => {
            void readFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        {fileError && <p role="alert">{fileError}</p>}
        {text.trim() && (
          <p role="status">
            {games.length === 0
              ? 'No encontramos partidas válidas que empiecen desde la posición inicial.'
              : `${games.length} ${games.length === 1 ? 'partida lista' : 'partidas listas'}.`}
            {games.length > 0 && skipped > 0 && ` ${skipped} no se pudieron leer.`}
            {total > MAX_PGN_GAMES && ` Se usan las primeras ${MAX_PGN_GAMES} de ${total}.`}
          </p>
        )}
        {player && (
          <div className="pgn-import__actions">
            <label htmlFor="pgn-player">¿Quién eres?</label>
            <select
              id="pgn-player"
              value={player}
              onChange={(event) => setChoice(event.target.value)}
              disabled={disabled}
            >
              {players.map((name) => <option key={name}>{name}</option>)}
            </select>
            <button type="button" disabled={disabled} onClick={() => onImport(selectedGames, player)}>
              Analizar {selectedGames.length} {selectedGames.length === 1 ? 'partida' : 'partidas'}
            </button>
          </div>
        )}
      </div>
    </details>
  )
}
