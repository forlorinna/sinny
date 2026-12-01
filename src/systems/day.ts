import type { GameState } from './save'
import { settleShipping } from './economy'
import { ageFarm } from './farming'
import { calendar, dawn, type Weather } from './time'

export type DayReport = { endedDay: number; forced: boolean; weather: Weather; shipping: { count: number; gold: number } }

export function finishDay(state: GameState, forced: boolean): DayReport {
  const current = state.clock
  ageFarm(state, current.day + 1)
  state.clock = dawn(state.seed, current.day + 1)
  state.energy = forced ? 85 : 100
  state.mine.health = 100
  state.mine.floors = {}
  if (calendar(state.clock.day).dayOfSeason === 1) state.farm.trees = {}
  return { endedDay: current.day, forced, weather: state.clock.weather, shipping: settleShipping(state) }
}
