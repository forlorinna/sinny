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
