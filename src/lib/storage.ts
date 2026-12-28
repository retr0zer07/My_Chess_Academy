import type { GameAnalysis } from '../types'
import type { TrainingTask } from './trainingPlan'
import type { TrainingProgress } from './training'
import type { AnalysisSnapshot } from './progress'

const STORAGE_KEY = 'my-chess-academy:analyses:v7'
const CACHE_DAYS = 120
const MAX_ENTRIES = 60
const PLAN_STORAGE_KEY = 'my-chess-academy:training-plan:v1'
const TRAINING_PROGRESS_KEY = 'my-chess-academy:training-progress:v1'
const PROGRESS_STORAGE_KEY = 'my-chess-academy:progress:v1'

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

export function getRecentAnalyses(username: string, limit = 10): GameAnalysis[] {
  const user = username.trim().toLocaleLowerCase()
  if (!user) return []
  const oldest = Date.now() - CACHE_DAYS * 24 * 60 * 60 * 1000
  return Object.values(loadStore())
    .filter((entry) =>
      entry.analyzedAt >= oldest &&
      [entry.white.username, entry.black.username].some(
        (name) => name.toLocaleLowerCase() === user,
      ),
    )
    .sort((left, right) => right.endTime - left.endTime)
    .slice(0, limit)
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

function planWeekKey(username: string, now = new Date()): string {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return `${username.toLocaleLowerCase()}:${monday.getFullYear()}-${monday.getMonth() + 1}-${monday.getDate()}`
}

export function getCompletedPlanTasks(username: string): string[] {
  const serialized = localStorage.getItem(PLAN_STORAGE_KEY)
  if (!serialized) return []
  const store = JSON.parse(serialized) as Record<string, string[]>
  const tasks = store[planWeekKey(username)]
  return Array.isArray(tasks) ? tasks : []
}

export function saveCompletedPlanTasks(
  username: string,
  completed: Iterable<string>,
): void {
  const serialized = localStorage.getItem(PLAN_STORAGE_KEY)
  const store = serialized
    ? (JSON.parse(serialized) as Record<string, string[]>)
    : {}
  const user = username.toLocaleLowerCase()
  for (const key of Object.keys(store)) {
    if (key.split(':')[0] === user) delete store[key]
  }
  store[planWeekKey(username)] = [...completed]
  localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(store))
}

export function taskFromPlan(
  tasks: TrainingTask[],
  taskId: string,
): TrainingTask | undefined {
  return tasks.find((task) => task.id === taskId)
}

export function getTrainingProgress(): TrainingProgress {
  const serialized = localStorage.getItem(TRAINING_PROGRESS_KEY)
  if (!serialized) return {}
  const parsed: unknown = JSON.parse(serialized)
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as TrainingProgress)
    : {}
}

export function saveTrainingProgress(progress: TrainingProgress): void {
  localStorage.setItem(TRAINING_PROGRESS_KEY, JSON.stringify(progress))
}

export function getProgressSnapshots(): AnalysisSnapshot[] {
  const serialized = localStorage.getItem(PROGRESS_STORAGE_KEY)
  if (!serialized) return []
  const parsed: unknown = JSON.parse(serialized)
  return Array.isArray(parsed) ? (parsed as AnalysisSnapshot[]) : []
}

export function saveProgressSnapshot(snapshot: AnalysisSnapshot): void {
  const snapshots = getProgressSnapshots()
  const existing = snapshots.findIndex((entry) => entry.id === snapshot.id)
  if (existing >= 0) snapshots[existing] = { ...snapshot, analyzedAt: snapshots[existing].analyzedAt }
  else snapshots.push(snapshot)
  localStorage.setItem(
    PROGRESS_STORAGE_KEY,
    JSON.stringify(snapshots.sort((left, right) => left.analyzedAt - right.analyzedAt).slice(-30)),
  )
}
