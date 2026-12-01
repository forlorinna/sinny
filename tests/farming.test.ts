import { describe, expect, it } from 'vitest'
import { fieldAction, ready } from '../src/systems/farming'
import { finishDay } from '../src/systems/day'
import { countItem } from '../src/systems/inventory'
import { newGame } from '../src/systems/save'
import { dawn } from '../src/systems/time'

describe('farming', () => {
  it('requires water, then harvests after three growing nights', () => {
    const state = newGame(1)
    const key = '11,14'
    fieldAction(state, key, 'soil')
    state.gear.selected = 'seed'
    fieldAction(state, key, 'soil')
    state.clock.weather = 'Sunny'
    finishDay(state, false)
    expect(state.farm.plots[key].age).toBe(0)
    for (let i = 0; i < 3; i++) {
      state.gear.selected = 'water'
      state.clock.weather = 'Sunny'
      fieldAction(state, key, 'soil')
      finishDay(state, false)
    }
    expect(ready(state.farm.plots[key])).toBe(true)
    fieldAction(state, key, 'soil')
    expect(countItem(state.bag, 'turnip')).toBe(1)
  })
  it('advances crops in rain and kills them out of season', () => {
    const state = newGame(51)
    state.farm.plots['1,1'] = { crop: 'sweetpea', wet: false, age: 2, dead: false }
    state.clock = { ...dawn(51, 27), weather: 'Rain' }
    finishDay(state, false)
    expect(state.farm.plots['1,1'].age).toBe(3)
    finishDay(state, false)
    expect(state.farm.plots['1,1'].dead).toBe(true)
  })
  it('regrows after harvest and refills upgraded watering cans', () => {
    const state = newGame(3)
    state.farm.plots['1,1'] = { crop: 'sweetpea', wet: true, age: 4, dead: false }
    fieldAction(state, '1,1', 'soil')
    expect(state.farm.plots['1,1'].age).toBe(2)
    state.gear.tiers.water = 2
    state.gear.selected = 'water'
    state.gear.water = 0
    fieldAction(state, '0,0', 'water')
    expect(state.gear.water).toBe(32)
  })
})
