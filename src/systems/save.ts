import { SPAWN, pointKey, type Place, type Point } from '../data/maps'
import { TOOLS } from '../data/tools'
import { freshCommunity, readCommunity, type Community } from './community'
import { dawn, DEFAULT_TICK_MS, PASS_OUT, WAKE, type Clock } from './time'
import { decimal, integer, record } from './validation'
import { freshEquipment, freshFarm, readEquipment, readFarm, type Equipment, type Farm } from './farming'
import { freshMine, readMine, type Mine } from './mine'
import { freshWallet, readWallet, type Wallet } from './economy'
import { addItem, createBag, readBag, removeItem, type Bag } from './inventory'

export type Settings = {
  music: number; sfx: number; joystick: number; leftHanded: boolean; tickMs: number
}
export type GameState = {
  version: 2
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

export const SLOTS = [1, 2, 3] as const
export type Slot = typeof SLOTS[number]
export const SETTINGS_KEY = 'bramble-hollow:settings'
const PREVIOUS_RPG_KEY = 'bramble-hollow:rpg'
const MVP_KEY = 'bramble-hollow:v1'
const slotKey = (slot: Slot) => `bramble-hollow:slot:${slot}`
type Reader = Pick<Storage, 'getItem'>
type Writer = Pick<Storage, 'setItem'>

export function newGame(seed: number): GameState {
  const bag = createBag()
  addItem(bag, 'seed:turnip', 10)
  addItem(bag, 'seed:sweetpea', 4)
  return {
    version: 2, seed, place: 'farm', position: { ...SPAWN }, clock: dawn(seed), energy: 100,
    farm: freshFarm(), gear: freshEquipment(), bag, wallet: freshWallet(), mine: freshMine(), community: freshCommunity(),
  }
}

function loadRpg(input: unknown): GameState | null {
  const data = record(input)
  if (!data || (data.version !== 1 && data.version !== 2)) return null
  const seed = integer(data.seed, -1, 0, 0xffffffff)
  if (seed < 0) return null
  const state = newGame(seed)
  if (data.place === 'house' || data.place === 'mine' || data.place === 'village') state.place = data.place
  const point = record(data.position)
  if (point) {
    state.position = { x: integer(point.x, SPAWN.x, 0, 100), y: integer(point.y, SPAWN.y, 0, 100) }
  }
  const clock = record(data.clock)
  if (clock) {
    state.clock = dawn(seed, integer(clock.day, 1, 1))
    state.clock.minute = integer(clock.minute, WAKE, WAKE, PASS_OUT)
    if (clock.weather === 'Rain' || clock.weather === 'Sunny') state.clock.weather = clock.weather
  }
  state.energy = integer(data.energy, 100, 0, 100)
  state.farm = readFarm(data.farm)
  state.gear = readEquipment(data.gear)
  state.bag = readBag(data.bag) ?? state.bag
  state.wallet = readWallet(data.wallet)
  state.mine = readMine(data.mine)
  state.community = readCommunity(data.community)
  return state
}

function migrateMvp(input: unknown): GameState | null {
  const data = record(input)
  if (!data || data.version !== 1 || (data.area !== 'farm' && data.area !== 'mine')) return null
  const state = newGame(42301)
  state.clock = dawn(state.seed, integer(data.day, 1, 1))
  state.clock.minute = integer(data.minutes, WAKE, WAKE, 1440)
  state.gear.selected = data.tool === 'seeds' ? 'seed' : TOOLS.find(tool => tool === data.tool) ?? 'hoe'
  const items = record(data.inventory)
  removeItem(state.bag, 'seed:turnip', 10)
  addItem(state.bag, 'seed:turnip', integer(items?.seeds, 10, 0, 99))
  addItem(state.bag, 'turnip', integer(items?.carrot, 0, 0, 99))
  addItem(state.bag, 'copper', integer(items?.ore, 0, 0, 99))
  for (const [key, rawPlot] of Object.entries(record(data.plots) ?? {})) {
    const [x, y] = key.split(',').map(Number)
    if (x < 8 || x > 18 || ![4, 6, 7, 8].includes(y) || pointKey(x, y) !== key) continue
    const plot = record(rawPlot)
    if (!plot) continue
    state.farm.plots[pointKey(x + 3, y + 10)] = {
      crop: typeof plot.growth === 'number' ? 'turnip' : null,
      age: integer(plot.growth, 0, 0, 3), wet: plot.watered === true, dead: false,
    }
  }
  return state
}

export type SlotRead = { status: 'ready'; state: GameState } | { status: 'empty' | 'corrupt' | 'unavailable' }

export function readSlot(storage: Reader, slot: Slot): SlotRead {
  let raw: string | null
  let mvp = false
  try {
    raw = storage.getItem(slotKey(slot))
    if (slot === 1 && raw === null) raw = storage.getItem(PREVIOUS_RPG_KEY)
    if (slot === 1 && raw === null) {
      raw = storage.getItem(MVP_KEY)
      mvp = true
    }
  } catch {
    return { status: 'unavailable' }
  }
  if (raw === null) return { status: 'empty' }
  try {
    const data: unknown = JSON.parse(raw)
    const state = mvp ? migrateMvp(data) : loadRpg(data)
    return state ? { status: 'ready', state } : { status: 'corrupt' }
  } catch {
    return { status: 'corrupt' }
  }
}

export function readSave(storage: Reader, slot: Slot = 1) {
  const result = readSlot(storage, slot)
  return result.status === 'ready' ? result.state : null
}

export function writeSave(storage: Writer, state: GameState, slot: Slot = 1) {
  try {
    storage.setItem(slotKey(slot), JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function readSettings(storage: Reader): Settings {
  let data: Record<string, unknown> | null = null
  try {
    data = record(JSON.parse(storage.getItem(SETTINGS_KEY) ?? '{}'))
  } catch {
    // Use defaults if settings are unavailable.
  }
  const volume = decimal(data?.volume, 0.5, 0, 1)
  return {
    music: decimal(data?.music, volume * 0.65, 0, 1),
    sfx: decimal(data?.sfx, volume, 0, 1),
    joystick: decimal(data?.joystick, 100, 75, 125),
    leftHanded: data?.leftHanded === true,
    tickMs: integer(data?.tickMs, DEFAULT_TICK_MS, 2_000, 15_000),
  }
}
