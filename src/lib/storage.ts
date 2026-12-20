import type { GameAnalysis } from '../types'

const STORAGE_KEY = 'my-chess-academy:analyses:v1'
const CACHE_DAYS = 120
const MAX_ENTRIES = 60

interface StoredAnalysis {
  [id: string]: GameAnalysis
}

function loadStore(): StoredAnalysis {
  const serialized = localStorage.getItem(STORAGE_KEY)
  if (!serialized) return {}

  const parsed: unknown = JSON.parse(serialized)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('La caché local tiene un formato desconocido.')
  }
  return parsed as StoredAnalysis
}

export function getCachedAnalysis(id: string): GameAnalysis | undefined {
  const entry = loadStore()[id]
  if (!entry) return undefined
  const age = Date.now() - entry.analyzedAt
  return age <= CACHE_DAYS * 24 * 60 * 60 * 1000 ? entry : undefined
}

export function saveAnalysis(analysis: GameAnalysis): void {
  const store = loadStore()
  store[analysis.id] = analysis
  const sortedEntries = Object.entries(store)
    .sort(([, left], [, right]) => right.analyzedAt - left.analyzedAt)
    .slice(0, MAX_ENTRIES)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(sortedEntries)))
}

export function clearAnalysisCache(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function countCachedAnalyses(): number {
  return Object.keys(loadStore()).length
}
