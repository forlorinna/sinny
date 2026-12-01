import { cropData, type CropId } from '../data/crops'
import { ITEMS, isItem, seedItem, type ItemId } from '../data/items'
import { BACKPACK_PRICES, STARTING_GOLD, TOOL_PRICES } from '../data/shop'
import { CAPACITY, type UpgradeableTool } from '../data/tools'
import { addItem, canAdd, removeItem } from './inventory'
import type { GameState } from './save'
import { integer, record } from './validation'

export type Wallet = { gold: number; shipping: Partial<Record<ItemId, number>> }
export type Transaction = 'ok' | 'gold' | 'space' | 'items' | 'max'
export const freshWallet = (): Wallet => ({ gold: STARTING_GOLD, shipping: {} })

export function readWallet(raw: unknown): Wallet {
  const data = record(raw)
  const wallet = freshWallet()
  wallet.gold = integer(data?.gold, STARTING_GOLD, 0, Number.MAX_SAFE_INTEGER)
  for (const [id, rawCount] of Object.entries(record(data?.shipping) ?? {})) {
    const count = integer(rawCount, 0, 1, 999_999)
    if (isItem(id) && count) wallet.shipping[id] = count
  }
  return wallet
}

export function buySeeds(state: GameState, crop: CropId, amount: number): Transaction {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 99) return 'items'
  const cost = cropData(crop).seedPrice * amount
  const id = seedItem(crop)
  if (state.wallet.gold < cost) return 'gold'
  if (!canAdd(state.bag, id, amount)) return 'space'
  addItem(state.bag, id, amount)
  state.wallet.gold -= cost
  return 'ok'
}

export function expandBag(state: GameState): Transaction {
  const size = state.bag.size
  if (size === 36) return 'max'
  const cost = BACKPACK_PRICES[size]
  if (state.wallet.gold < cost) return 'gold'
  state.wallet.gold -= cost
  for (let i = 0; i < 12; i++) state.bag.slots.push(null)
  state.bag.size = size === 12 ? 24 : 36
  return 'ok'
}

export function upgradeTool(state: GameState, tool: UpgradeableTool): Transaction {
  const current = state.gear.tiers[tool]
  if (current === 2) return 'max'
  const next = current === 0 ? 1 : 2
  const price = TOOL_PRICES[next]
  if (state.wallet.gold < price.gold) return 'gold'
  if (!removeItem(state.bag, price.ore, price.amount)) return 'items'
  state.wallet.gold -= price.gold
  state.gear.tiers[tool] = next
  if (tool === 'water') state.gear.water = CAPACITY[next]
  return 'ok'
}

export function consign(state: GameState, id: ItemId, amount: number) {
  if (!removeItem(state.bag, id, amount)) return false
  state.wallet.shipping[id] = (state.wallet.shipping[id] ?? 0) + amount
  return true
}

export function settleShipping(state: GameState) {
  let count = 0
  let gold = 0
  for (const [id, quantity] of Object.entries(state.wallet.shipping)) {
    if (!isItem(id)) continue
    count += quantity
    gold += ITEMS[id].sale * quantity
  }
  state.wallet.shipping = {}
  state.wallet.gold += gold
  return { count, gold }
}
