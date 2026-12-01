import type Phaser from 'phaser'
import type { Effect } from '../systems/farming'

const COLORS: Record<Effect, number> = {
  soil: 0xc39162, water: 0x9acdd0, wood: 0xb78155, pickup: 0xf4cf80,
  stone: 0xabb3b1, swing: 0xf6df9e, hurt: 0xec977f,
}
type Particle = { square: Phaser.GameObjects.Rectangle; life: number; vx: number; vy: number }
type Popup = { text: Phaser.GameObjects.Text; life: number }

export class Feedback {
  private particles: Particle[] = []
  private popups: Popup[] = []
  private nextParticle = 0
  private nextPopup = 0

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < 52; i++) {
      const square = scene.add.rectangle(0, 0, 2, 2).setDepth(2610).setVisible(false)
      this.particles.push({ square, life: 0, vx: 0, vy: 0 })
    }
    for (let i = 0; i < 8; i++) {
      const text = scene.add.text(0, 0, '', {
        color: '#ffe6ad', stroke: '#26353b', strokeThickness: 2,
        fontFamily: 'monospace', fontSize: 8,
      }).setOrigin(0.5).setDepth(2620).setVisible(false)
      this.popups.push({ text, life: 0 })
    }
  }

  burst(effect: Effect, x: number, y: number, label?: string) {
    for (let i = 0; i < 8; i++) {
      const particle = this.particles[this.nextParticle]
      this.nextParticle = (this.nextParticle + 1) % this.particles.length
      particle.life = 375
      particle.vx = (Math.random() - 0.5) * 38
      particle.vy = -16 - Math.random() * 18
      particle.square.setPosition(x, y).setFillStyle(COLORS[effect]).setAlpha(1).setVisible(true)
    }
    if (label) {
      const popup = this.popups[this.nextPopup]
      this.nextPopup = (this.nextPopup + 1) % this.popups.length
      popup.life = 850
      popup.text.setText(label).setPosition(x, y - 8).setAlpha(1).setVisible(true)
    }
  }

  update(delta: number) {
    const dt = delta / 1000
    for (const particle of this.particles) {
      if (particle.life <= 0) continue
      particle.life -= delta
      const square = particle.square
      if (particle.life <= 0) square.setVisible(false)
      else {
        particle.vy += dt * 120
        square.setPosition(square.x + particle.vx * dt, square.y + particle.vy * dt)
        square.setAlpha(particle.life / 375)
      }
    }
    for (const popup of this.popups) {
      if (popup.life <= 0) continue
      popup.life -= delta
      if (popup.life <= 0) popup.text.setVisible(false)
      else popup.text.setY(popup.text.y - 17 * dt).setAlpha(Math.min(1, popup.life / 260))
    }
  }
}
