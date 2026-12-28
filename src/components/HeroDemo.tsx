import { useState } from 'react'
import { ChessBoard } from './GameReview'

const EXAMPLES = {
  mistake: {
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    title: '3…Nf6?? permite mate',
    text: 'El caballo ataca la dama, pero deja sin defender f7: 4.Qxf7# termina la partida.',
  },
  fix: {
    fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4',
    title: '3…g6 resuelve la amenaza',
    text: 'El peón bloquea el camino de la dama hacia f7 y la obliga a retirarse.',
  },
} as const

export default function HeroDemo() {
  const [view, setView] = useState<keyof typeof EXAMPLES>('mistake')
  const example = EXAMPLES[view]
  const isMistake = view === 'mistake'

  return (
    <div className="hero-demo">
      <div className="hero-demo__tabs" role="group" aria-label="Ejemplo de análisis">
        <button type="button" aria-pressed={isMistake} onClick={() => setView('mistake')}>
          El error
        </button>
        <button type="button" aria-pressed={!isMistake} onClick={() => setView('fix')}>
          La corrección
        </button>
      </div>
      <div role="img" aria-label={`Tablero de ejemplo. ${example.title}`}>
        <ChessBoard
          fen={example.fen}
          orientation="white"
          playedMove="g8f6"
          bestMove="g7g6"
          playedVerdict="blunder"
          showPlayedHighlights={isMistake}
          showPlayedArrow={isMistake}
          showBestHighlights={!isMistake}
          showBestArrow={!isMistake}
        />
      </div>
      <div className={`hero-demo__caption hero-demo__caption--${view}`} aria-live="polite">
        <strong>{example.title}</strong>
        <p>{example.text}</p>
      </div>
    </div>
  )
}
