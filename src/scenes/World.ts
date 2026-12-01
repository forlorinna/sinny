import Phaser from 'phaser'
import { farmMap, houseMap, pointKey, TILE, Tile, type Place, type Prop, type WorldMap } from '../data/maps'
import { Player } from '../entities/player'
import { writeSave, type GameState } from '../systems/save'
import { button, element, ui } from '../ui/interface'

export class World extends Phaser.Scene {
  private state!: GameState
  private map!: WorldMap
  private player!: Player
  private props = new Map<string, Prop>()
  private target!: Phaser.GameObjects.Graphics

  constructor() { super('World') }

  create(state: GameState) {
    this.state = state
    this.map = state.place === 'house' ? houseMap() : farmMap()
    this.props.clear()
    const tiles = this.make.tilemap({ data: this.map.tiles, tileWidth: TILE, tileHeight: TILE })
    const set = tiles.addTilesetImage('ground', 'ground', TILE, TILE, 0, 0, 0)!
    tiles.createLayer(0, set, 0, 0)!.setDepth(-2)
    this.map.props.forEach(prop => this.addProp(prop))
    const position = this.walkable(state.position.x, state.position.y) ? state.position : this.map.spawn
    this.player = new Player(this, position)
    const camera = this.cameras.main
    camera.setBounds(0, 0, tiles.widthInPixels, tiles.heightInPixels)
    camera.setRoundPixels(true)
    camera.centerOn(this.player.sprite.x, this.player.sprite.y)
    camera.startFollow(this.player.sprite, true, 0.20, 0.20)
    this.target = this.add.graphics().setDepth(-1)
    this.target.lineStyle(1, 0xffe6b3, 0.8).strokeRect(0.5, 0.5, 15, 15)
    ui.showGame(true)
    ui.close()
    ui.identity.textContent = state.place === 'house' ? 'Farmhouse' : 'Bramble Farm'
    ui.stats.textContent = ''
    ui.onAction = () => this.act()
    ui.onMenu = () => this.pause()
    ui.onCycle = () => ui.toast('Tools are stored in the farmhouse.')
    this.updateTarget()
  }

  update(_time: number, delta: number) {
    if (ui.paused) return
    const keys = ui.keys
    const x = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'))
    const y = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'))
    this.player.move(x || ui.x, y || ui.y, delta, this.walkable)
    this.updateTarget()
  }

  private addProp(prop: Prop) {
    if (prop.kind !== 'cottage') this.props.set(pointKey(prop.x, prop.y), prop)
    if (prop.kind === 'tree' || prop.kind === 'cottage' || prop.kind === 'bed') {
      const x = prop.x * TILE + 8
      const y = prop.y * TILE + 15
      this.add.image(x, y, prop.kind).setOrigin(0.5, 1).setDepth(y)
    }
  }

  private readonly walkable = (x: number, y: number) => {
    const tile = this.map.tiles[y]?.[x]
    return tile !== undefined && tile !== Tile.Wall && tile !== Tile.Water && tile !== Tile.WaterEdge
      && !this.props.has(pointKey(x, y))
  }

  private frontX() { return Math.floor(this.player.sprite.x / TILE) + this.player.facing.x }
  private frontY() { return Math.floor(this.player.sprite.y / TILE) + this.player.facing.y }

  private updateTarget() {
    const x = this.frontX()
    const y = this.frontY()
    this.target.setPosition(x * TILE, y * TILE).setVisible(this.map.tiles[y]?.[x] !== undefined)
    const kind = this.props.get(pointKey(x, y))?.kind
    const label = kind === 'houseDoor' ? 'Enter' : kind === 'return' ? 'Exit' : kind === 'bed' ? 'Rest' : 'Use'
    if (ui.action.textContent !== label) ui.action.textContent = label
  }

  private act() {
    if (ui.paused) return
    const prop = this.props.get(pointKey(this.frontX(), this.frontY()))
    if (prop?.kind === 'houseDoor') this.travel('house', 8, 9)
    else if (prop?.kind === 'return') this.travel('farm', 8, 9)
    else if (prop?.kind === 'bed') ui.toast('You take a moment to rest.')
    else ui.toast('Face a doorway or an object and press Use.')
  }

  private travel(place: Place, x: number, y: number) {
    this.state.place = place
    this.state.position = { x, y }
    writeSave(localStorage, this.state)
    this.scene.restart(this.state)
  }

  private save() {
    this.state.position = {
      x: Math.floor(this.player.sprite.x / TILE),
      y: Math.floor(this.player.sprite.y / TILE),
    }
    return writeSave(localStorage, this.state)
  }

  private pause() {
    const resume = () => ui.close()
    ui.onBack = resume
    const options = element('div', 'stack')
    options.append(button('Resume', resume, 'primary'),
      button('Settings', () => ui.settingsPanel(() => this.pause())),
      button('Save', () => ui.toast(this.save() ? 'Farm saved.' : 'The save could not be written.')),
      button('Save & quit to menu', () => {
        if (this.save()) this.scene.start('Menu')
        else ui.toast('The save could not be written.')
      }))
    ui.panel('Paused', '', options)
  }
}
