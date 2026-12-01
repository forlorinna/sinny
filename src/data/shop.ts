import type { ItemId } from './items'
import type { Tier } from './tools'

export const STARTING_GOLD = 140
export const BACKPACK_PRICES = { 12: 180, 24: 420, 36: 0 }
export const TOOL_PRICES: Record<Exclude<Tier, 0>, { gold: number; ore: ItemId; amount: number }> = {
  1: { gold: 95, ore: 'copper', amount: 4 },
  2: { gold: 220, ore: 'iron', amount: 5 },
}
