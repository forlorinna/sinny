import { isItem, type ItemId } from '../data/items'
import { integer, record } from './validation'

export const STACK_LIMIT = 99
export const BAG_SIZES = [12, 24, 36] as const
export type BagSize = typeof BAG_SIZES[number]
export type Stack = { id: ItemId; count: number }
export type Bag = { size: BagSize; slots: (Stack | null)[] }

export function createBag(size: BagSize = 12): Bag {
  return { size, slots: Array.from({ length: size }, () => null) }
}

export function countItem(bag: Bag, id: ItemId) {
  return bag.slots.reduce((total, stack) => total + (stack?.id === id ? stack.count : 0), 0)
}

export function canAdd(bag: Bag, id: ItemId, amount: number) {
  let room = 0
  for (const stack of bag.slots) {
    room += !stack ? STACK_LIMIT : stack.id === id ? STACK_LIMIT - stack.count : 0
  }
  return Number.isSafeInteger(amount) && amount > 0 && room >= amount
}

export function addItem(bag: Bag, id: ItemId, amount: number) {
  if (!canAdd(bag, id, amount)) return false
  for (const stack of bag.slots) {
    if (stack?.id !== id) continue
    const added = Math.min(amount, STACK_LIMIT - stack.count)
    stack.count += added
    amount -= added
    if (amount === 0) return true
  }
  for (let i = 0; i < bag.size && amount > 0; i++) {
    if (bag.slots[i]) continue
    const count = Math.min(amount, STACK_LIMIT)
    bag.slots[i] = { id, count }
    amount -= count
  }
  return true
}

export function removeItem(bag: Bag, id: ItemId, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || countItem(bag, id) < amount) return false
  for (let i = 0; i < bag.size && amount > 0; i++) {
    const stack = bag.slots[i]
    if (stack?.id !== id) continue
    const count = Math.min(stack.count, amount)
    stack.count -= count
    amount -= count
    if (!stack.count) bag.slots[i] = null
  }
  return true
}

export function readBag(raw: unknown): Bag | null {
  const data = record(raw)
  if (!data || !Array.isArray(data.slots)) return null
  const size = BAG_SIZES.find(option => option === data.size) ?? 12
  const bag = createBag(size)
  for (let i = 0; i < size; i++) {
    const stack = record(data.slots[i])
    if (!stack || !isItem(stack.id)) continue
    const count = integer(stack.count, 0, 1, STACK_LIMIT)
    if (count) bag.slots[i] = { id: stack.id, count }
  }
  return bag
}
