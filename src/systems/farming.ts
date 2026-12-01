import { cropData, isCrop, type CropId } from '../data/crops'
import { ITEMS, seedItem, type ItemId } from '../data/items'
import { CAPACITY, COOLDOWN, ENERGY_COST, TOOLS, UPGRADEABLE, type Tier, type Tool, type UpgradeableTool } from '../data/tools'
import { addItem, canAdd, removeItem } from './inventory'
import type { GameState } from './save'
import { calendar } from './time'
import { integer, record } from './validation'

export type Plot = { crop: CropId | null; age: number; wet: boolean; dead: boolean }
export type Farm = { plots: Record<string, Plot>; trees: Record<string, 1 | 2> }
export type Equipment = { selected: Tool; seed: CropId; water: number; tiers: Record<UpgradeableTool, Tier> }
export type FieldTarget = 'soil' | 'water' | 'tree' | 'other'
export type Effect = 'soil' | 'water' | 'wood' | 'pickup' | 'stone' | 'swing' | 'hurt'
export type Interaction = { message: string; effect?: Effect; cooldown?: number }

export const freshFarm = (): Farm => ({ plots: {}, trees: {} })
export const freshEquipment = (): Equipment =>
  ({ selected: 'hoe', seed: 'turnip', water: CAPACITY[0], tiers: { hoe: 0, water: 0, axe: 0, pickaxe: 0 } })

export function readFarm(input: unknown): Farm {
  const data = record(input)
  const farm = freshFarm()
  for (const [key, value] of Object.entries(record(data?.plots) || {})) {
    if (!/^\d{1,2},\d{1,2}$/.test(key)) continue
    const plot = record(value)
    if (!plot) continue
    const crop = isCrop(plot.crop) ? plot.crop : null
    const age = crop ? integer(plot.age, 0, 0, cropData(crop).days) : 0
    farm.plots[key] = { crop, age, wet: plot.wet === true, dead: !!crop && plot.dead === true }
  }
  for (const [key, value] of Object.entries(record(data?.trees) || {})) {
    if (/^\d{1,2},\d{1,2}$/.test(key) && (value === 1 || value === 2)) farm.trees[key] = value
  }
  return farm
}

export function readEquipment(input: unknown): Equipment {
  const data = record(input)
  const gear = freshEquipment()
  gear.selected = TOOLS.find(tool => tool === data?.selected) ?? 'hoe'
  if (isCrop(data?.seed)) gear.seed = data.seed
  const tiers = record(data?.tiers)
  for (const tool of UPGRADEABLE) gear.tiers[tool] = integer(tiers?.[tool], 0, 0, 2) as Tier
  gear.water = integer(data?.water, CAPACITY[gear.tiers.water], 0, CAPACITY[gear.tiers.water])
  return gear
}

export function ageFarm(state: GameState, nextDay: number) {
  const season = calendar(nextDay).season
  for (const plot of Object.values(state.farm.plots)) {
    if (plot.crop && !plot.dead) {
      const crop = cropData(plot.crop)
      if (!crop.seasons.includes(season)) plot.dead = true
      else if (plot.wet || state.clock.weather === 'Rain') plot.age = Math.min(crop.days, plot.age + 1)
    }
    plot.wet = false
  }
}

export function ready(plot: Plot | undefined) {
  return !!plot?.crop && !plot.dead && plot.age >= cropData(plot.crop).days
}

export function spendEnergy(state: GameState, amount: number) {
  if (state.energy < amount) return false
  state.energy -= amount
  return true
}

export function eat(state: GameState, id: ItemId) {
  const amount = ITEMS[id].energy
  if (!amount || state.energy >= 100 || !removeItem(state.bag, id, 1)) return false
  state.energy = Math.min(100, state.energy + amount)
  return true
}

export function fieldAction(state: GameState, key: string, target: FieldTarget): Interaction {
  const gear = state.gear
  const tool = gear.selected
  const plot = state.farm.plots[key]
  if (target === 'water' && tool === 'water') {
    gear.water = CAPACITY[gear.tiers.water]
    return { message: 'Watering can refilled.', effect: 'water' }
  }

  if (target === 'tree' && tool === 'axe') {
    const phase = state.farm.trees[key]
    if (phase === 2) return { message: 'The stump is already cleared.' }
    const wood = phase === 1 ? 2 : 3
    if (!canAdd(state.bag, 'wood', wood)) return { message: 'Your bag is full.' }
    const tier = gear.tiers.axe
    if (!spendEnergy(state, ENERGY_COST[tier])) return { message: 'You are out of stamina.' }
    addItem(state.bag, 'wood', wood)
    state.farm.trees[key] = phase === 1 ? 2 : 1
    return { message: `+${wood} wood`, effect: 'wood', cooldown: COOLDOWN[tier] }
  }
  if (target !== 'soil') {
    return { message: target === 'tree' ? 'Use the axe on trees and stumps.' : 'Face a garden plot, tree, or the pond.' }
  }

  if (plot?.crop && ready(plot)) {
    const crop = cropData(plot.crop)
    if (!addItem(state.bag, plot.crop, 1)) return { message: 'Your bag is full.' }
    if (crop.regrow) plot.age = crop.days - crop.regrow
    else { plot.crop = null; plot.age = 0 }
    plot.wet = false
    return { message: `+1 ${crop.label.toLowerCase()}`, effect: 'pickup' }
  }

  if (tool === 'hoe') {
    if (plot && !plot.dead) return { message: 'This plot is already tilled.' }
    const tier = gear.tiers.hoe
    if (!spendEnergy(state, ENERGY_COST[tier])) return { message: 'You are out of stamina.' }
    state.farm.plots[key] = { crop: null, age: 0, wet: false, dead: false }
    return { message: 'Soil tilled.', effect: 'soil', cooldown: COOLDOWN[tier] }
  }
  if (tool === 'seed') {
    if (!plot || plot.dead) return { message: 'Till the plot with the hoe first.' }
    if (plot.crop) return { message: 'A crop is already planted here.' }
    const crop = cropData(gear.seed)
    if (!crop.seasons.includes(calendar(state.clock.day).season)) {
      return { message: `${crop.label} grows in ${crop.seasons.join(' and ')}.` }
    }
    if (!removeItem(state.bag, seedItem(gear.seed), 1)) return { message: 'Choose another seed in the bag.' }
    plot.crop = gear.seed
    plot.age = 0
    return { message: `${crop.label} planted.`, effect: 'soil' }
  }
  if (tool === 'water') {
    if (!plot || plot.dead) return { message: 'Till the plot before watering.' }
    if (plot.wet || state.clock.weather === 'Rain') return { message: 'This plot is already watered.' }
    if (!gear.water) return { message: 'Refill the watering can at the pond.' }
    const tier = gear.tiers.water
    if (!spendEnergy(state, ENERGY_COST[tier])) return { message: 'You are out of stamina.' }
    gear.water--
    plot.wet = true
    return { message: `Watered · ${gear.water} charges left`, effect: 'water', cooldown: COOLDOWN[tier] }
  }
  return { message: 'Select the hoe, seeds, or watering can here.' }
}
