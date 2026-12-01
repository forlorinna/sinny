import Phaser from 'phaser'
import { HEIGHT, WIDTH } from './data/maps'
import { Boot, Preload } from './scenes/Boot'
import { Menu } from './scenes/Menu'
import { Farm, House, MineScene, Village } from './scenes/World'
import './style.css'

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#18292b',
  scale: { width: WIDTH, height: HEIGHT, mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { pixelArt: true, roundPixels: true },
  scene: [Boot, Preload, Menu, Farm, House, Village, MineScene],
})
