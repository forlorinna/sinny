import type Phaser from 'phaser'
import { ENEMIES } from '../data/enemies'
import { TILE } from '../data/maps'
import type { GameState } from '../systems/save'
import { defeatEnemy, floorState, type Encounter, type Floor } from '../systems/mine'
import type { Player } from './player'

type EnemyActor = {
  data: Encounter; sprite: Phaser.GameObjects.Image; hp: number; pushX: number; pushY: number
}

export class MineActors {
  private enemies: EnemyActor[] = []
  private immuneUntil = 0

  constructor(
    scene: Phaser.Scene, private state: GameState, private floor: Floor,
    private walkable: (x: number, y: number) => boolean,
  ) {
    const progress = floorState(state.mine)
    for (const entry of floor.enemies) {
      if (progress.defeated[entry.id]) continue
      const sprite = scene.add.image(entry.x * TILE + 8, entry.y * TILE + 8, entry.kind).setDepth(entry.y * TILE + 8)
      this.enemies.push({ data: entry, sprite, hp: ENEMIES[entry.kind].health, pushX: 0, pushY: 0 })
    }
  }

  update(player: Player, time: number, delta: number) {
    const p = player.sprite
    let damage = 0
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue
      const sprite = enemy.sprite
      const type = ENEMIES[enemy.data.kind]
      const dx = p.x - sprite.x
      const dy = p.y - sprite.y
      const distance = Math.hypot(dx, dy)
      if (distance < 12 && time > this.immuneUntil) {
        this.immuneUntil = time + 900
        damage = type.damage
        const pushX = Math.sign(dx || 1) * 10
        const pushY = Math.sign(dy) * 10
        if (this.canMove(p.x + pushX, p.y)) p.x += pushX
        if (this.canMove(p.x, p.y + pushY)) p.y += pushY
      }
      const pulse = enemy.data.kind === 'slime' && time % 760 > 500 ? 0.12 : 1
      const pursuit = distance > 5 && distance < type.range ? type.speed * pulse / Math.max(1, distance) : 0
      const dt = Math.min(40, delta) / 1000
      const x = sprite.x + (dx * pursuit + enemy.pushX) * dt
      const y = sprite.y + (dy * pursuit + enemy.pushY) * dt
      if (this.canMove(x, sprite.y)) sprite.x = x
      if (this.canMove(sprite.x, y)) sprite.y = y
      const depth = Math.round(sprite.y)
      if (sprite.depth !== depth) sprite.setDepth(depth)
      enemy.pushX *= 0.82
      enemy.pushY *= 0.82
    }
    p.setAlpha(time < this.immuneUntil && Math.round(time / 92) % 2 === 0 ? 0.55 : 1)
    return damage
  }

  swing(player: Player) {
    const { x, y } = player.sprite
    const facing = player.facing
    let message = 'You swing your sword.'
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue
      const dx = enemy.sprite.x - x
      const dy = enemy.sprite.y - y
      const reach = dx * facing.x + dy * facing.y
      const across = Math.abs(dx * facing.y - dy * facing.x)
      if (reach < -5 || reach > 29 || across > 18) continue
      enemy.hp--
      if (enemy.hp > 0) {
        enemy.pushX = facing.x * 115
        enemy.pushY = facing.y * 115
        message = `${ENEMIES[enemy.data.kind].label} hit.`
      } else {
        enemy.sprite.setVisible(false)
        const drop = defeatEnemy(this.state, enemy.data, this.floor.enemies)
        message = drop?.collected ? `Defeated ${ENEMIES[enemy.data.kind].label.toLowerCase()} · item collected`
          : 'Enemy defeated. Your backpack was full.'
      }
    }
    return message
  }

  private canMove(x: number, y: number) {
    return this.walkable(Math.floor(x / TILE), Math.floor(y / TILE))
  }
}
