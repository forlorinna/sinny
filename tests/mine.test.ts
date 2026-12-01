import { expect, it } from 'vitest'
import { Tile } from '../src/data/maps'
import { countItem } from '../src/systems/inventory'
import { defeatEnemy, enterFloor, floorState, generateFloor, minePassOut, mineRock } from '../src/systems/mine'
import { finishDay } from '../src/systems/day'
import { newGame } from '../src/systems/save'

it('generates 15 deterministic floors with exactly one ladder on walkable ground each', () => {
  expect(generateFloor(9, 4)).toEqual(generateFloor(9, 4))
  expect(generateFloor(10, 4)).not.toEqual(generateFloor(9, 4))
  for (let floor = 1; floor <= 15; floor++) {
    const map = generateFloor(999, floor)
    const ladders = map.rocks.filter(rock => rock.ladder)
    expect(ladders).toHaveLength(1)
    expect(map.tiles[ladders[0].y][ladders[0].x]).not.toBe(Tile.Wall)
  }
})

it('records ore, defeated enemies, checkpoints, and a capped pass-out loss', () => {
  const state = newGame(4)
  enterFloor(state.mine, 5)
  expect(state.mine.checkpoint).toBe(5)
  const floor = generateFloor(state.seed, 5)
  state.gear.selected = 'pickaxe'
  const rock = floor.rocks[0]
  mineRock(state, rock)
  mineRock(state, rock)
  expect(countItem(state.bag, 'copper')).toBe(1)
  expect(floorState(state.mine).damage[rock.id]).toBe(rock.hardness)
  for (const enemy of floor.enemies) defeatEnemy(state, enemy, floor.enemies)
  expect(state.mine.cleared[5]).toBe(true)
  state.wallet.gold = 3
  expect(minePassOut(state)).toBe(3)
  expect(state.mine.health).toBe(100)
  finishDay(state, false)
  expect(state.mine.floors).toEqual({})
  expect(state.mine.cleared[5]).toBe(true)
  expect(state.mine.checkpoint).toBe(5)
})
