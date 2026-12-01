import { expect, it } from 'vitest'
import { BUNDLE } from '../src/data/quests'
import { acceptQuest, completeQuest, donate, giveGift, hearts } from '../src/systems/community'
import { addItem } from '../src/systems/inventory'
import { newGame } from '../src/systems/save'

it('limits gifts, awards hearts, and pays each quest once', () => {
  const state = newGame(3)
  addItem(state.bag, 'sweetpea', 2)
  expect(giveGift(state, 'mira', 'sweetpea')).toBe('liked')
  expect(hearts(state, 'mira')).toBe(1)
  expect(giveGift(state, 'mira', 'sweetpea')).toBe('today')
  expect(acceptQuest(state, 'table')).toBe(true)
  expect(completeQuest(state, 'table')).toBe(false)
  addItem(state.bag, 'turnip', 2)
  expect(completeQuest(state, 'table')).toBe(true)
  expect(completeQuest(state, 'table')).toBe(false)
  expect(state.wallet.gold).toBe(230)
})

it('activates the ending only after all six one-time donations', () => {
  const state = newGame(9)
  expect(donate(state, 'wood')).toBe('missing')
  for (const [index, entry] of BUNDLE.entries()) {
    addItem(state.bag, entry.item, entry.count)
    expect(donate(state, entry.item)).toBe(index === BUNDLE.length - 1 ? 'restored' : 'donated')
    expect(donate(state, entry.item)).toBe('done')
  }
  expect(state.community.restored).toBe(true)
})
