import { cellNoise } from '../util/random'

export const TILE = 16
export const WIDTH = 384
export const HEIGHT = 216
export const SPAWN = { x: 11, y: 13 }

export type Place = 'farm' | 'house' | 'mine' | 'village'
export type Point = { x: number; y: number }

export const Tile = {
  Grass: 0, GrassLight: 1, Flowers: 2, Path: 3, Soil: 4, Water: 5,
  WaterEdge: 6, Boards: 7, Wall: 8, Floor: 9, Stone: 10, StoneLight: 11,
} as const
export type TileId = typeof Tile[keyof typeof Tile]

export type PropKind = 'tree' | 'cottage' | 'houseDoor' | 'bed' | 'return' | 'shipping' | 'mineDoor' | 'mineExit' | 'ladder' | 'rock' | 'villageGate' | 'farmGate' | 'board' | 'npc'
export type Prop = { kind: PropKind; x: number; y: number; id?: string }
export type WorldMap = { tiles: TileId[][]; props: Prop[]; spawn: Point }

const inside = (x: number, y: number, left: number, top: number, right: number, bottom: number) =>
  x >= left && x <= right && y >= top && y <= bottom
export const pointKey = (x: number, y: number) => `${x},${y}`

export function farmMap(): WorldMap {
  const props: Prop[] = [
    { kind: 'cottage', x: 8, y: 7 }, { kind: 'houseDoor', x: 8, y: 8 },
    { kind: 'mineDoor', x: 34, y: 11 },
    { kind: 'shipping', x: 10, y: 11 }, { kind: 'villageGate', x: 39, y: 12 },
  ]
  const tiles = Array.from({ length: 26 }, (_, y) => Array.from({ length: 42 }, (_, x) => {
    const noise = cellNoise(x, y)
    if (inside(x, y, 3, 14, 7, 19) || inside(x, y, 2, 15, 8, 18)) {
      return y === 14 || x === 2 || x === 8 ? Tile.WaterEdge : Tile.Water
    }
    if (inside(x, y, 32, 9, 36, 10)) return Tile.Wall
    if (inside(x, y, 6, 6, 10, 7)) return Tile.Wall
    if (inside(x, y, 11, 14, 21, 19)) return Tile.Soil
    if ((y === 12 && x >= 7 && x < 40) || (x === 8 && y >= 8 && y < 12)) return Tile.Path
    const edge = x <= 1 || x >= 40 || y <= 2 || y >= 23
    if ((edge && noise % 4 === 0) || (!inside(x, y, 5, 5, 36, 19) && noise % 31 === 0)) {
      props.push({ kind: 'tree', x, y, id: pointKey(x, y) })
    }
    if (noise % 8 === 0) return Tile.Flowers
    return noise % 3 === 0 ? Tile.GrassLight : Tile.Grass
  }))
  return { tiles, props, spawn: SPAWN }
}

export function houseMap(): WorldMap {
  const tiles = Array.from({ length: 12 }, (_, y) => Array.from({ length: 17 }, (_, x) => {
    if (y < 2 || y === 11 || x === 0 || x === 16) return Tile.Wall
    return inside(x, y, 5, 4, 11, 8) ? Tile.Floor : Tile.Boards
  }))
  return {
    tiles, spawn: { x: 8, y: 9 },
    props: [{ kind: 'bed', x: 5, y: 4 }, { kind: 'return', x: 8, y: 10 }],
  }
}

export function villageMap(restored: boolean): WorldMap {
  const props: Prop[] = [
    { kind: 'farmGate', x: 2, y: 12 }, { kind: 'board', x: 18, y: 10 },
    { kind: 'cottage', x: 10, y: 7 }, { kind: 'cottage', x: 25, y: 7 },
  ]
  const tiles = Array.from({ length: 23 }, (_, y) => Array.from({ length: 34 }, (_, x) => {
    const noise = cellNoise(x + 50, y)
    if (inside(x, y, 8, 6, 12, 7) || inside(x, y, 23, 6, 27, 7)) return Tile.Wall
    if ((y === 12 && x > 1 && x < 32) || ((x === 10 || x === 25) && y >= 8 && y < 12)
      || inside(x, y, 16, 10, 21, 14)) return Tile.Path
    const edge = x < 2 || y < 4 || x > 30 || y > 19
    if (edge && noise % 5 === 0) props.push({ kind: 'tree', x, y })
    if ((restored && inside(x, y, 13, 9, 23, 16) && noise % 3 === 0) || noise % 8 === 0) return Tile.Flowers
    return noise % 3 === 0 ? Tile.GrassLight : Tile.Grass
  }))
  return { tiles, props, spawn: { x: 3, y: 12 } }
}
