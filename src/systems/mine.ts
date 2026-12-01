import { ENEMIES, type EnemyId } from '../data/enemies'
import type { ItemId } from '../data/items'
import { pointKey, Tile, type Point, type Prop, type WorldMap } from '../data/maps'
import { COOLDOWN, ENERGY_COST } from '../data/tools'
import { random } from '../util/random'
import { spendEnergy, type Interaction } from './farming'
import { addItem, canAdd } from './inventory'
import type { GameState } from './save'
import { integer, record } from './validation'

export const FINAL_FLOOR = 15
type Deposit = 'stone' | 'copper' | 'iron' | 'goldOre'
export type Rock = Point & { loot: Deposit; ladder: boolean; id: string; hardness: number }
export type Encounter = Point & { kind: EnemyId; id: string }
export type Floor = WorldMap & { rocks: Rock[]; enemies: Encounter[] }
type FloorState = { damage: Record<string, number>; defeated: Record<string, true> }
export type Mine = {
  floor: number
  checkpoint: number
  health: number
  floors: Record<string, FloorState>
  cleared: Record<string, true>
}

export const freshMine = (): Mine => ({ floor: 1, checkpoint: 0, health: 100, floors: {}, cleared: {} })

export function readMine(input: unknown): Mine {
  const mine = freshMine()
  const data = record(input)
  mine.floor = integer(data?.floor, 1, 1, FINAL_FLOOR)
  mine.checkpoint = [0, 5, 10, 15].find(value => value === data?.checkpoint) ?? 0
  mine.health = integer(data?.health, 100, 1, 100)
  const floors = record(data?.floors)
  const cleared = record(data?.cleared)
  for (let i = 1; i <= FINAL_FLOOR; i++) {
    const source = record(floors?.[i])
    if (cleared?.[i] === true) mine.cleared[i] = true
    if (!source) continue
    const target = floorState(mine, i)
    for (const [key, damage] of Object.entries(record(source.damage) ?? {})) {
      if (/^\d{1,2},\d{1,2}$/.test(key) && integer(damage, 0, 1, 4)) target.damage[key] = damage as number
    }
    for (const [key, defeated] of Object.entries(record(source.defeated) ?? {})) {
      if (/^e\d{1,2}$/.test(key) && defeated === true) target.defeated[key] = true
    }
  }
  return mine
}

export function floorState(mine: Mine, floor = mine.floor) {
  return mine.floors[floor] ??= { damage: {}, defeated: {} }
}

export function generateFloor(seed: number, floor: number): Floor {
  const rng = random(seed ^ Math.imul(floor, 0xa511e9b3))
  const column = (size: number) => Math.floor(rng() * size)
  const spawn = { x: 3, y: 9 }
  const props: Prop[] = [{ kind: 'mineExit', x: 2, y: 9 }]
  const tiles = Array.from({ length: 19 }, (_, y) => Array.from({ length: 29 }, (_, x) => {
    const edge = x === 0 || y === 0 || x === 28 || y === 18
    const pillar = x > 7 && x < 24 && y > 2 && y < 16 && y !== 9 && x % 6 <= 1 && y % 5 === 2
    if (edge || pillar) return Tile.Wall
    return rng() < 0.34 ? Tile.StoneLight : Tile.Stone
  }))
  const taken = new Set([pointKey(spawn.x, spawn.y), '2,9', '4,9'])
  const rocks: Rock[] = []
  const enemies: Encounter[] = []
  const putRock = (x: number, y: number, loot: Deposit, ladder = false) => {
    const id = pointKey(x, y)
    taken.add(id)
    const hardness = loot === 'goldOre' ? 4 : loot === 'iron' ? 3 : 2
    rocks.push({ x, y, id, loot, ladder, hardness })
  }
  putRock(8, 9, 'copper')
  putRock(14, 9, floor >= 5 ? 'iron' : 'copper')
  if (floor >= 9) putRock(19, 9, 'goldOre')
  putRock(22 + column(4), 9, 'stone', true)
  // Seeded interior positions are traversable floor cells away from the entry.
  for (let i = 0; i < 64 && rocks.length < 13 + Math.floor(floor / 3); i++) {
    const x = 5 + column(22)
    const y = 2 + column(15)
    if (tiles[y][x] === Tile.Wall || taken.has(pointKey(x, y)) || y === 9) continue
    const roll = rng()
    const loot = floor >= 9 && roll < 0.15 ? 'goldOre' : floor >= 4 && roll < 0.35 ? 'iron'
      : roll < 0.59 ? 'copper' : 'stone'
    putRock(x, y, loot)
  }
  for (let i = 0; i < 60 && enemies.length < Math.min(5, 2 + Math.floor(floor / 4)); i++) {
    const x = 7 + column(19)
    const y = 3 + column(13)
    const key = pointKey(x, y)
    if (tiles[y][x] === Tile.Wall || taken.has(key)) continue
    const index = enemies.length
    const kind = index === 0 ? 'slime' : index === 1 || floor < 4 ? 'bat' : 'crab'
    enemies.push({ x, y, id: `e${index}`, kind })
    taken.add(key)
  }
  return { tiles, props, spawn, rocks, enemies }
}

export function enterFloor(mine: Mine, floor: number) {
  if (!Number.isInteger(floor) || floor < 1 || floor > FINAL_FLOOR) return false
  mine.floor = floor
  if (floor % 5 === 0) mine.checkpoint = Math.max(mine.checkpoint, floor)
  return true
}

export function mineRock(state: GameState, rock: Rock): Interaction {
  if (state.gear.selected !== 'pickaxe') return { message: 'Equip your pickaxe to mine this rock.' }
  const progress = floorState(state.mine)
  const damage = progress.damage[rock.id] ?? 0
  if (damage >= rock.hardness) return { message: 'This rock is already cleared.' }
  const tier = state.gear.tiers.pickaxe
  const next = Math.min(rock.hardness, damage + tier + 1)
  if (next === rock.hardness && !canAdd(state.bag, rock.loot, 1)) return { message: 'Make room in your backpack first.' }
  if (!spendEnergy(state, ENERGY_COST[tier])) return { message: 'You are out of stamina.' }
  progress.damage[rock.id] = next
  if (next < rock.hardness) return { message: 'Rock cracked.', effect: 'stone', cooldown: COOLDOWN[tier] }
  addItem(state.bag, rock.loot, 1)
  return {
    message: rock.ladder ? 'A ladder was hidden under the rock!' : `+1 ${rock.loot === 'goldOre' ? 'gold ore' : rock.loot}`,
    effect: 'pickup', cooldown: COOLDOWN[tier],
  }
}

export function defeatEnemy(state: GameState, encounter: Encounter, all: readonly Encounter[]) {
  const floor = floorState(state.mine)
  if (floor.defeated[encounter.id]) return undefined
  floor.defeated[encounter.id] = true
  if (all.every(enemy => floor.defeated[enemy.id])) state.mine.cleared[state.mine.floor] = true
  const drop: ItemId = ENEMIES[encounter.kind].drop
  return { drop, collected: addItem(state.bag, drop, 1) }
}

export function minePassOut(state: GameState) {
  const loss = Math.min(state.wallet.gold, Math.max(5, Math.floor(state.wallet.gold * 0.08)))
  state.wallet.gold -= loss
  state.mine.health = 100
  state.energy = Math.max(20, state.energy)
  return loss
}
