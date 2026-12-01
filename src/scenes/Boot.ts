import Phaser from 'phaser'
import { buildArt, titleBackdrop } from '../data/art'

export class Boot extends Phaser.Scene {
  constructor() { super('Boot') }

  create() { this.scene.start('Preload') }
}

export class Preload extends Phaser.Scene {
  constructor() { super('Preload') }

  preload() {
    buildArt(this)
    titleBackdrop(this)
  }

  create() { this.scene.start('Menu') }
}
