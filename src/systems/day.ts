import type { GameState } from './save'
import { ageFarm } from './farming'
import { dawn, type Weather } from './time'

export type DayReport = { endedDay: number; forced: boolean; weather: Weather }

export function finishDay(state: GameState, forced: boolean): DayReport {
  const current = state.clock
  ageFarm(state, current.day + 1)
  state.clock = dawn(state.seed, current.day + 1)
  state.energy = forced ? 85 : 100
  return { endedDay: current.day, forced, weather: state.clock.weather }
}
