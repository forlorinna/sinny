import { expect, it } from 'vitest'
import { newGame, readSave, writeSave } from '../src/systems/save'

it('round-trips a save and ignores malformed input', () => {
  let raw = ''
  const storage = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value } }
  const state = newGame(123)
  expect(writeSave(storage, state)).toBe(true)
  expect(readSave(storage)).toEqual(state)
  raw = 'broken'
  expect(readSave(storage)).toBeNull()
})

it('reads separate slots, migrates both old formats, and never throws on corrupt storage', () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
  }
  const initial = newGame(111)
  initial.wallet.gold = 180
  values.set('bramble-hollow:rpg', JSON.stringify({ ...initial, version: 1 }))
  expect(readSave(storage)).toMatchObject({ version: 2, seed: 111, wallet: { gold: 180 } })
  expect(readSave(storage, 2)).toBeNull()
  expect(writeSave(storage, newGame(222), 2)).toBe(true)
  expect(readSave(storage, 2)?.seed).toBe(222)

  values.delete('bramble-hollow:rpg')
  values.set('bramble-hollow:v1', JSON.stringify({
    version: 1, area: 'farm', day: 2, tool: 'seeds',
    inventory: { seeds: 7, carrot: 4, ore: 1 },
    plots: { '8,6': { growth: 2, watered: true } },
  }))
  expect(readSave(storage)).toMatchObject({
    version: 2, clock: { day: 2 }, gear: { selected: 'seed' },
    farm: { plots: { '11,16': { crop: 'turnip', age: 2, wet: true } } },
  })
  values.set('bramble-hollow:slot:1', 'null')
  expect(readSave(storage)).toBeNull()
  expect(readSave({ getItem: () => { throw new Error('disabled') } })).toBeNull()
})
