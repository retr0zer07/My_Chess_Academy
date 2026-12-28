export type PlayerColor = 'white' | 'black'

export interface ChessPlayer {
  username: string
  rating: number
  result: string
}

export interface ChessComGame {
  /** Set for imported games that have no Chess.com id. */
  id?: string
  url: string
  pgn: string
  fen: string
  time_control: string
  time_class: string
  end_time: number
  rated: boolean
  white: ChessPlayer
  black: ChessPlayer
}

export type MoveVerdict =
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'

export interface MoveAssessment {
  ply: number
  moveNumber: number
  color: PlayerColor
  san: string
  uci: string
  bestMove: string
  principalVariation: string
  responseLine: string
  fenBefore: string
  fenAfter: string
  evaluationBefore: number
  evaluationAfter: number
  expectedBefore: number
  expectedAfter: number
  qualityDrop: number
  mateBefore: number | null
  mateAfter: number | null
  centipawnLoss: number
  verdict: MoveVerdict
  alternatives: Array<{
    move: string
    san: string
    evaluation: number
    mate: number | null
    pv: string
    pvSan: string
    rank: number
  }>
  playedEvaluation: number
  confidence: 'high' | 'medium' | 'low'
}

export interface PlayerSummary {
  username: string
  rating: number
  result: string
  accuracy: number
  averageCentipawnLoss: number
  inaccuracies: number
  mistakes: number
  blunders: number
}

export interface GameAnalysis {
  id: string
  pgn: string
  gameUrl: string
  endTime: number
  timeControl: string
  timeClass: string
  rated: boolean
  white: PlayerSummary
  black: PlayerSummary
  moves: MoveAssessment[]
  engine: string
  depth: number
  analyzedAt: number
}

export interface AnalysisProgress {
  completedGames: number
  totalGames: number
  currentGame: number
  currentPosition: number
  totalPositions: number
  opponent: string
  phase: 'loading' | 'restoring-cache' | 'analyzing' | 'complete'
}
