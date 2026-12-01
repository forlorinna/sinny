import Phaser from 'phaser'
import { WORLD_SCENES } from './World'
import { newGame, readSave, writeSave } from '../systems/save'
import { button, element, ui } from '../ui/interface'

export class Menu extends Phaser.Scene {
  constructor() { super('Menu') }

  create() {
    this.add.image(0, 0, 'hollow-cover').setOrigin(0)
    this.add.image(27, 158, 'tree').setOrigin(0.5, 1).setScale(2.8)
    this.add.image(360, 182, 'tree').setOrigin(0.5, 1).setScale(2.4)
    this.render()
  }

  private render() {
    ui.showGame(false)
    ui.onBack = () => this.render()
    const options = element('div', 'stack')
    const save = readSave(localStorage)
    const resume = button('Continue', () => { if (save) this.scene.start(WORLD_SCENES[save.place], { state: save }) }, 'primary')
    resume.disabled = !save
    options.append(resume, button('New Game', () => {
      if (save) {
        const confirm = element('div', 'stack')
        confirm.append(button('Start over', () => this.startNew(), 'primary'), button('Back', () => this.render()))
        ui.panel('Start a new farm?', 'Starting over will replace your saved farm.', confirm)
      } else this.startNew()
    }), button('Settings', () => ui.settingsPanel(() => this.render())))
    ui.panel('Bramble Hollow', 'Grow a farm in a valley worth restoring.', options, 'title-panel')
  }

  private startNew() {
    const state = newGame(Date.now() >>> 0)
    writeSave(localStorage, state)
    this.scene.start(WORLD_SCENES.farm, { state })
  }
}
