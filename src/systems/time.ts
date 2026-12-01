import { random } from '../util/random'

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const
export type Season = typeof SEASONS[number]
export type Weather = 'Sunny' | 'Rain'
export const DAYS_PER_SEASON = 28
export const WAKE = 6 * 60
export const PASS_OUT = 26 * 60
export const DEFAULT_TICK_MS = 10_000

export type Clock = { day: number; minute: number; weather: Weather }
export type ClockAdvance = { clock: Clock; remainder: number; forcedSleep: boolean }

export function calendar(day: number) {
  const index = day - 1
  return {
    season: SEASONS[Math.floor(index / DAYS_PER_SEASON) % SEASONS.length],
    dayOfSeason: index % DAYS_PER_SEASON + 1,
    year: Math.floor(index / (DAYS_PER_SEASON * SEASONS.length)) + 1,
  }
}

export function weatherFor(seed: number, day: number): Weather {
  return day > 1 && random(seed ^ Math.imul(day, 0x9e3779b1))() < 0.28 ? 'Rain' : 'Sunny'
}

export function dawn(seed: number, day = 1): Clock {
  return { day, minute: WAKE, weather: weatherFor(seed, day) }
}

export function advanceClock(clock: Clock, elapsed: number, tickMs = DEFAULT_TICK_MS): ClockAdvance {
  const ticks = Math.floor(elapsed / Math.max(1, tickMs))
  const minute = Math.min(PASS_OUT, clock.minute + ticks * 10)
  return {
    clock: minute === clock.minute ? clock : { ...clock, minute },
    remainder: elapsed % Math.max(1, tickMs),
    forcedSleep: minute === PASS_OUT,
  }
}

export function formatTime(total: number) {
  const hours = Math.floor(total / 60) % 24
  return `${hours % 12 || 12}:${String(total % 60).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
}

export function eveningTint(minute: number) {
  return Math.max(0, Math.min(0.61, (minute - 17 * 60) / 420), (8 * 60 - minute) / 740)
}
