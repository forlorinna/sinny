import { expect, it } from 'vitest'
import { buySeeds, consign, expandBag, upgradeTool } from '../src/systems/economy'
import { addItem, countItem } from '../src/systems/inventory'
import { finishDay } from '../src/systems/day'
import { newGame } from '../src/systems/save'

it('buys seeds, settles shipping once, and adds backpack slots', () => {
  const state = newGame(32)
  expect(buySeeds(state, 'turnip', 5)).toBe('ok')
  expect(state.wallet.gold).toBe(80)
  expect(countItem(state.bag, 'seed:turnip')).toBe(15)
  addItem(state.bag, 'turnip', 4)
  expect(consign(state, 'turnip', 4)).toBe(true)
  expect(state.wallet.gold).toBe(80)
  expect(finishDay(state, false).shipping).toEqual({ count: 4, gold: 100 })
  expect(expandBag(state)).toBe('ok')
  expect(state.bag.size).toBe(24)
  expect(finishDay(state, false).shipping.gold).toBe(0)
})

it('requires ore and gold atomically and upgrades watering capacity', () => {
  const state = newGame(3)
  expect(upgradeTool(state, 'water')).toBe('items')
  expect(state.wallet.gold).toBe(140)
  addItem(state.bag, 'copper', 4)
  expect(upgradeTool(state, 'water')).toBe('ok')
  expect(state.gear.water).toBe(20)
  expect(countItem(state.bag, 'copper')).toBe(0)
  expect(state.wallet.gold).toBe(45)
})
