import { expect, it } from 'vitest'
import { addItem, countItem, createBag, readBag, removeItem } from '../src/systems/inventory'

it('stacks up to 99, fills additional slots, and removes across stacks', () => {
  const bag = createBag()
  expect(addItem(bag, 'wood', 105)).toBe(true)
  expect(bag.slots.slice(0, 2)).toEqual([{ id: 'wood', count: 99 }, { id: 'wood', count: 6 }])
  expect(removeItem(bag, 'wood', 102)).toBe(true)
  expect(countItem(bag, 'wood')).toBe(3)
  expect(bag.slots[0]).toBeNull()
})

it('makes failed additions atomic and filters corrupt stacks', () => {
  const bag = createBag()
  addItem(bag, 'wood', 99 * 11 + 98)
  expect(addItem(bag, 'wood', 2)).toBe(false)
  expect(countItem(bag, 'wood')).toBe(99 * 11 + 98)
  expect(readBag({ size: 24, slots: [{ id: 'wood', count: 999 }, { id: 'bad', count: 10 }] })?.slots.slice(0, 2))
    .toEqual([null, null])
})
