import { SPAWN, type Place, type Point } from '../data/maps'
import { dawn, PASS_OUT, WAKE, type Clock } from './time'
import { integer, record } from './validation'
import { freshEquipment, freshFarm, readEquipment, readFarm, type Equipment, type Farm } from './farming'
import { freshCommunity, readCommunity, type Community } from './community'
import { freshMine, readMine, type Mine } from './mine'
import { freshWallet, readWallet, type Wallet } from './economy'
import { addItem, createBag, readBag, type Bag } from './inventory'

export type Settings = { volume: number }
export type GameState = {
  version: 1
  seed: number
  place: Place
  position: Point
  clock: Clock
  energy: number
  farm: Farm
  gear: Equipment
  bag: Bag
  wallet: Wallet
  mine: Mine
  community: Community
}

export const SAVE_KEY = 'bramble-hollow:rpg'
export const SETTINGS_KEY = 'bramble-hollow:settings'

export function newGame(seed: number): GameState {
  const bag = createBag()
  addItem(bag, 'seed:turnip', 10)
  addItem(bag, 'seed:sweetpea', 4)
  return {
    version: 1, seed, place: 'farm', position: { ...SPAWN }, clock: dawn(seed), energy: 100,
    farm: freshFarm(), gear: freshEquipment(), bag, wallet: freshWallet(), mine: freshMine(), community: freshCommunity(),
  }
}

export function readSave(storage: Pick<Storage, 'getItem'>): GameState | null {
  try {
    const raw = storage.getItem(SAVE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<GameState>
    if (data.version !== 1 || !Number.isSafeInteger(data.seed)) return null
    const state = newGame(data.seed!)
    if (data.place === 'house' || data.place === 'mine' || data.place === 'village') state.place = data.place
    if (Number.isSafeInteger(data.position?.x) && Number.isSafeInteger(data.position?.y)) {
      state.position = data.position!
    }
    const clock = record(data.clock)
    if (clock) {
      state.clock = dawn(state.seed, integer(clock.day, 1, 1))
      state.clock.minute = integer(clock.minute, WAKE, WAKE, PASS_OUT)
    }
    state.energy = integer(data.energy, 100, 0, 100)
    state.farm = readFarm(data.farm)
    state.gear = readEquipment(data.gear)
    state.bag = readBag(data.bag) ?? state.bag
    state.wallet = readWallet(data.wallet)
    state.mine = readMine(data.mine)
    state.community = readCommunity(data.community)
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
