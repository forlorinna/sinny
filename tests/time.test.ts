import { describe, expect, it } from 'vitest'
import { advanceClock, calendar, dawn, formatTime, PASS_OUT, weatherFor } from '../src/systems/time'
import { finishDay } from '../src/systems/day'
import { newGame } from '../src/systems/save'

describe('calendar and sleep', () => {
  it('rolls every 28 days and starts a new year after winter', () => {
    expect(calendar(28)).toEqual({ season: 'Spring', dayOfSeason: 28, year: 1 })
    expect(calendar(29)).toEqual({ season: 'Summer', dayOfSeason: 1, year: 1 })
    expect(calendar(85).season).toBe('Winter')
    expect(calendar(113)).toEqual({ season: 'Spring', dayOfSeason: 1, year: 2 })
  })
  it('keeps partial tick time and forces sleep at 2 AM', () => {
    expect(advanceClock(dawn(1), 10_490)).toMatchObject({ clock: { minute: 370 }, remainder: 490 })
    const next = advanceClock({ ...dawn(1), minute: PASS_OUT - 10 }, 250, 250)
    expect(next.forcedSleep).toBe(true)
    expect(formatTime(next.clock.minute)).toBe('2:00 AM')
  })
  it('applies the overnight penalty and deterministically chooses tomorrow’s weather', () => {
    const state = newGame(77)
    expect(finishDay(state, true)).toMatchObject({ endedDay: 1, forced: true, weather: weatherFor(77, 2) })
    expect(state.energy).toBe(85)
    expect(state.clock.day).toBe(2)
    expect(state.clock.minute).toBe(360)
  })
})
