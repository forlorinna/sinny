import { SPAWN, type Place, type Point } from '../data/maps'

export type Settings = { volume: number }
export type GameState = {
  version: 1
  seed: number
  place: Place
  position: Point
}

export const SAVE_KEY = 'bramble-hollow:rpg'
export const SETTINGS_KEY = 'bramble-hollow:settings'

export function newGame(seed: number): GameState {
  return { version: 1, seed, place: 'farm', position: { ...SPAWN } }
}

export function readSave(storage: Pick<Storage, 'getItem'>): GameState | null {
  try {
    const raw = storage.getItem(SAVE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<GameState>
    if (data.version !== 1 || !Number.isSafeInteger(data.seed)) return null
    const state = newGame(data.seed!)
    if (data.place === 'house') state.place = 'house'
    if (Number.isSafeInteger(data.position?.x) && Number.isSafeInteger(data.position?.y)) {
      state.position = data.position!
    }
    return state
  } catch {
    return null
  }
}

export function writeSave(storage: Pick<Storage, 'setItem'>, state: GameState) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function readSettings(storage: Pick<Storage, 'getItem'>): Settings {
  try {
    const data = JSON.parse(storage.getItem(SETTINGS_KEY) || '{}') as Partial<Settings>
    if (typeof data.volume === 'number' && Number.isFinite(data.volume)) {
      return { volume: Math.max(0, Math.min(1, data.volume)) }
    }
  } catch {
    // Use defaults if settings are unavailable.
  }
  return { volume: 0.45 }
}
