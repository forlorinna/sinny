import type Phaser from 'phaser'
import { TILE, type Point } from '../data/maps'

export class Player {
  readonly sprite: Phaser.GameObjects.Sprite
  readonly facing: Point = { x: 0, y: 1 }
  private animation = 0

  constructor(scene: Phaser.Scene, position: Point) {
    this.sprite = scene.add.sprite(position.x * TILE + 8, position.y * TILE + 8, 'player', 0)
      .setOrigin(0.5, 0.65).setDepth(position.y * TILE + 8)
  }

  move(x: number, y: number, delta: number, walkable: (x: number, y: number) => boolean, speed = 52) {
    if (Math.abs(x) + Math.abs(y) < 0.16) {
      this.animation = 0
      this.setFrame()
      return
    }
    const horizontal = Math.abs(x) === Math.abs(y) ? this.facing.x !== 0 : Math.abs(x) > Math.abs(y)
    this.facing.x = horizontal ? Math.sign(x) : 0
    this.facing.y = horizontal ? 0 : Math.sign(y)
    const length = Math.max(1, Math.hypot(x, y))
    const sprite = this.sprite
    const distance = (Math.min(delta, 45) / 1000) * speed / length
    const nextX = sprite.x + x * distance
    const nextY = sprite.y + y * distance
    let moved = false
    if (x && this.fits(nextX, sprite.y, walkable)) { sprite.x = nextX; moved = true }
    if (y && this.fits(sprite.x, nextY, walkable)) { sprite.y = nextY; moved = true }
    this.animation = moved ? (this.animation + delta) % 330 : 0
    this.setFrame()
  }

  private setFrame() {
    const direction = this.facing.y > 0 ? 0 : this.facing.x < 0 ? 1 : this.facing.x > 0 ? 2 : 3
    this.sprite.setFrame(direction * 2 + Number(this.animation > 165))
    const depth = Math.round(this.sprite.y)
    if (this.sprite.depth !== depth) this.sprite.setDepth(depth)
  }

  private fits(x: number, y: number, walkable: (x: number, y: number) => boolean) {
    const left = Math.floor((x - 4) / TILE)
    const right = Math.floor((x + 4) / TILE)
    const top = Math.floor((y - 4) / TILE)
    const bottom = Math.floor((y + 4) / TILE)
    return walkable(left, top) && walkable(right, top) && walkable(left, bottom) && walkable(right, bottom)
  }
}
