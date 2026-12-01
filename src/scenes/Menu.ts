import Phaser from 'phaser'
import { Capacitor } from '@capacitor/core'
import { WORLD_SCENES } from './World'
import { audio } from '../systems/audio'
import { calendar } from '../systems/time'
import { newGame, readSlot, SLOTS, writeSave, type GameState, type Slot } from '../systems/save'
import { browserStorage } from '../util/storage'
import { button, element, ui } from '../ui/interface'

const ANDROID_DOWNLOAD = 'https://github.com/forlorinna/sinny/releases/download/latest/bramble-hollow.apk'

export class Menu extends Phaser.Scene {
  constructor() { super('Menu') }

  create(data?: { note?: string }) {
    this.add.image(0, 0, 'hollow-cover').setOrigin(0)
    this.add.image(27, 158, 'tree').setOrigin(0.5, 1).setScale(2.8)
    this.add.image(360, 182, 'tree').setOrigin(0.5, 1).setScale(2.4)
    audio.music('menu')
    this.render()
    if (data?.note) ui.toast(data.note)
  }

  private render() {
    ui.showGame(false)
    ui.onBack = () => this.render()
    const options = element('div', 'stack')
    const resume = button('Continue', () => this.chooseSlot(false), 'primary')
    const canResume = SLOTS.some(slot => readSlot(browserStorage, slot).status === 'ready')
    const newGameButton = button('New Game', () => this.chooseSlot(true), canResume ? '' : 'primary')
    if (canResume) options.append(resume, newGameButton)
    else options.append(newGameButton, button('Continue', () => this.chooseSlot(false)))
    if (!Capacitor.isNativePlatform()) {
      const download = element('a', 'title-download', 'Download Android APK')
      download.href = ANDROID_DOWNLOAD
      download.target = '_blank'
      download.rel = 'noopener noreferrer'
      options.append(download)
    }
    options.append(button('Settings', () => ui.settingsPanel(() => this.render())))
    ui.panel('Bramble Hollow', 'Grow a farm in a valley worth restoring.', options, 'title-panel')
  }

  private chooseSlot(starting: boolean) {
    const options = element('div', 'stack')
    for (const slot of SLOTS) {
      const result = readSlot(browserStorage, slot)
      const row = element('div', 'shop-row')
      const summary = element('div')
      summary.append(element('strong', '', `Slot ${slot}`))
      if (result.status === 'ready') {
        const date = calendar(result.state.clock.day)
        summary.append(element('p', '', `Year ${date.year} · ${date.season} ${date.dayOfSeason} · ${result.state.wallet.gold}g`))
      } else summary.append(element('p', '', result.status === 'empty' ? 'Empty'
        : result.status === 'corrupt' ? 'Save could not be read' : 'Storage unavailable'))
      row.append(summary)
      if (starting) {
        row.append(button(result.status === 'empty' ? 'Start farm' : result.status === 'unavailable' ? 'Play' : 'Replace', () => {
          if (result.status === 'empty' || result.status === 'unavailable') this.startNew(slot)
          else this.confirmReplace(slot)
        }))
      } else if (result.status === 'ready') row.append(button('Load', () => this.play(slot, result.state), 'primary'))
      options.append(row)
    }
    const back = () => this.render()
    options.append(button('Back', back))
    ui.onBack = back
    ui.panel(starting ? 'New Game' : 'Continue', 'Choose a save slot.', options)
  }

  private confirmReplace(slot: Slot) {
    const content = element('div', 'stack')
    const back = () => this.chooseSlot(true)
    content.append(button('Replace farm', () => this.startNew(slot), 'primary'), button('Back', back))
    ui.onBack = back
    ui.panel(`Replace slot ${slot}?`, 'Starting over will erase this slot’s progress.', content)
  }

  private startNew(slot: Slot) {
    const state = newGame(Date.now() >>> 0)
    const written = writeSave(browserStorage, state, slot)
    this.play(slot, state, written ? undefined : 'Save storage is unavailable. Progress may be lost after closing.')
  }

  private play(slot: Slot, state: GameState, note?: string) {
    this.scene.start(WORLD_SCENES[state.place], { state, slot, note })
  }
}
