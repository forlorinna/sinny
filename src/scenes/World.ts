import Phaser from 'phaser'
import { HEIGHT, WIDTH, farmMap, houseMap, villageMap, pointKey, TILE, Tile, type Place, type Prop, type WorldMap } from '../data/maps'
import { advanceClock, calendar, eveningTint, formatTime } from '../systems/time'
import { finishDay, type DayReport } from '../systems/day'
import { cropData } from '../data/crops'
import { CAPACITY, TOOL_NAMES, TOOLS } from '../data/tools'
import { fieldAction, ready } from '../systems/farming'
import { NPC_IDS, isNpc, npcData, scheduleSlot } from '../data/npcs'
import { dialogue, ending, questPanel, restoration } from '../ui/community'
import { shippingPanel } from '../ui/economy'
import { bagPanel } from '../ui/bag'
import { FINAL_FLOOR, enterFloor, floorState, generateFloor, minePassOut, mineRock, type Floor } from '../systems/mine'
import { MineActors } from '../entities/mineActors'
import { Player } from '../entities/player'
import { audio } from '../systems/audio'
import { Feedback } from '../entities/feedback'
import { browserStorage } from '../util/storage'
import { writeSave, type GameState, type Slot } from '../systems/save'
import { button, element, ui } from '../ui/interface'

export const WORLD_SCENES: Record<Place, string> = { farm: 'Farm', house: 'House', mine: 'Mine', village: 'Village' }
type Arrival = { state: GameState; slot: Slot; elapsed?: number; note?: string; report?: DayReport }

export class World extends Phaser.Scene {
  private state!: GameState
  private slot: Slot = 1
  private blocked: boolean[][] = []
  private lastFrontX = -99
  private lastFrontY = -99
  private feedback!: Feedback
  private slash?: Phaser.GameObjects.Graphics
  private slashUntil = 0
  private rain?: Phaser.GameObjects.Graphics
  private rainPhase = 0
  private map!: WorldMap
  private player!: Player
  private props = new Map<string, Prop>()
  private scenery = new Map<string, Phaser.GameObjects.Image>()
  private plots = new Map<string, Phaser.GameObjects.Image[]>()
  private nextAction = 0
  private gold = element('div', 'gold')
  private clockText = element('div')
  private energyText = element('span')
  private energy = element('meter')
  private health = element('meter')
  private healthText = element('span')
  private mineFloor?: Floor
  private mineActors?: MineActors
  private light?: Phaser.GameObjects.Image
  private arrivalNote = ''
  private elapsed = 0
  private tint!: Phaser.GameObjects.Rectangle
  private pendingReport?: DayReport
  private leaving = false
  private target!: Phaser.GameObjects.Graphics

  constructor(key: string) { super(key) }

  create({ state, slot, elapsed = 0, note, report }: Arrival) {
    this.state = state
    this.slot = slot
    audio.music(state.place)
    this.lastFrontX = this.lastFrontY = -99
    this.leaving = false
    this.elapsed = elapsed
    this.mineFloor = state.place === 'mine' ? generateFloor(state.seed, state.mine.floor) : undefined
    this.map = this.mineFloor ?? (state.place === 'house' ? houseMap()
      : state.place === 'village' ? villageMap(state.community.restored) : farmMap())
    this.blocked = this.map.tiles.map(row => row.map(tile => tile === Tile.Water || tile === Tile.WaterEdge || tile === Tile.Wall))
    this.mineActors = undefined
    this.slash = undefined
    this.slashUntil = 0
    this.rain = undefined
    this.rainPhase = 0
    this.light = undefined
    this.props.clear()
    this.scenery.clear()
    this.plots.clear()
    this.nextAction = 0
    const tiles = this.make.tilemap({ data: this.map.tiles, tileWidth: TILE, tileHeight: TILE })
    const set = tiles.addTilesetImage('ground', 'ground', TILE, TILE, 0, 0, 0)!
    const layer = tiles.createLayer(0, set, 0, 0)!.setDepth(-2)
    if (state.place === 'farm' || state.place === 'village') {
      const season = calendar(state.clock.day).season
      if (season !== 'Spring') {
        const color = season === 'Summer' ? 0xf9eeaf : season === 'Autumn' ? 0xffcb92 : 0xabc9ff
        layer.forEachTile(tile => { if (tile.index <= Tile.Flowers) tile.tint = color })
      }
      if (state.clock.weather === 'Rain') this.rain = this.add.graphics().setScrollFactor(0).setDepth(2900)
    }
    this.map.props.forEach(prop => this.addProp(prop))
    this.redrawPlots()
    for (const rock of this.mineFloor?.rocks ?? []) this.drawRock(rock.id)
    const position = this.walkable(state.position.x, state.position.y) ? state.position : this.map.spawn
    this.player = new Player(this, position)
    if (state.place === 'village') this.scheduleNpc()
    this.addWayfinding()
    if (this.mineFloor) {
      this.mineActors = new MineActors(this, state, this.mineFloor, this.walkable)
      this.slash = this.add.graphics().setDepth(2600)
      this.light = this.add.image(this.player.sprite.x, this.player.sprite.y, 'mine-light').setDepth(2500)
    }
    const camera = this.cameras.main
    camera.setBounds(0, 0, tiles.widthInPixels, tiles.heightInPixels)
    camera.setRoundPixels(true)
    camera.centerOn(this.player.sprite.x, this.player.sprite.y)
    camera.startFollow(this.player.sprite, true, 0.20, 0.20)
    this.target = this.add.graphics().setDepth(-1)
    this.target.lineStyle(1, 0xffe6b3, 0.8).strokeRect(0.5, 0.5, 15, 15)
    this.feedback = new Feedback(this)
    this.tint = this.add.rectangle(0, 0, WIDTH, HEIGHT, 0x1b254d).setOrigin(0).setScrollFactor(0).setDepth(3000)
    ui.showGame(true)
    ui.close()
    ui.identity.textContent = state.place === 'house' ? 'Farmhouse'
      : state.place === 'mine' ? `Hollow Mine · Floor ${state.mine.floor}`
        : state.place === 'village' ? 'Hollow Village' : 'Bramble Farm'
    const vitals = element('div', 'vitals')
    this.energy.max = 100
    this.energy.setAttribute('aria-label', 'Stamina')
    vitals.append(this.energyText, this.energy)
    const life = element('div', 'vitals life')
    this.health.max = 100
    this.health.setAttribute('aria-label', 'Health')
    life.append(this.healthText, this.health)
    ui.stats.replaceChildren(this.clockText, vitals, ...(this.mineFloor ? [life] : []), this.gold)
    this.updateClock()
    this.updateGear()
    ui.onAction = () => this.act()
    ui.onMenu = () => this.pause()
    ui.onCycle = () => {
      this.nextAction = 0
      this.state.gear.selected = TOOLS[(TOOLS.indexOf(this.state.gear.selected) + 1) % TOOLS.length]
      this.updateGear()
      this.updateTarget(true)
    }
    this.updateTutorial()
    this.updateTarget()
    const onHidden = () => { if (document.hidden && !this.leaving) this.save() }
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', this.saveOnPageHide)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', this.saveOnPageHide)
    })
    if (note) ui.toast(note)
    if (report) this.showReport(report)
  }

  update(_time: number, delta: number) {
    if (ui.paused || this.leaving || document.hidden) return
    this.elapsed += delta
    if (this.elapsed >= ui.settings.tickMs) {
      const next = advanceClock(this.state.clock, this.elapsed, ui.settings.tickMs)
      this.elapsed = next.remainder
      if (next.forcedSleep) { this.sleep(true); return }
      this.state.clock = next.clock
      this.updateClock()
      if (this.state.place === 'village') {
        this.scheduleNpc()
        this.updateTarget(true)
      }
    }
    this.feedback.update(delta)
    if (this.slashUntil && this.time.now >= this.slashUntil) {
      this.slash?.clear()
      this.slashUntil = 0
    }
    if (this.rain) this.drawRain(delta)
    const keys = ui.keys
    const x = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'))
    const y = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'))
    this.player.move(x || ui.x, y || ui.y, delta, this.walkable, this.state.energy < 20 ? 37 : 58)
    if (this.mineActors) {
      const damage = this.mineActors.update(this.player, this.time.now, delta)
      this.light?.setPosition(this.player.sprite.x, this.player.sprite.y)
      if (damage) this.mineDamage(damage)
    }
    this.updateTarget()
  }

  private addProp(prop: Prop) {
    const key = pointKey(prop.x, prop.y)
    const tree = prop.kind === 'tree' && this.state.place === 'farm' ? this.state.farm.trees[key] : undefined
    if (tree === 2) return
    if (prop.kind !== 'cottage') {
      this.props.set(key, prop)
      this.blocked[prop.y][prop.x] = true
    }
    if (['tree', 'cottage', 'bed', 'shipping', 'mineDoor', 'mineExit', 'ladder', 'farmGate', 'villageGate', 'board', 'npc'].includes(prop.kind)) {
      const x = prop.x * TILE + 8
      const y = prop.y * TILE + 15
      const texture = tree === 1 ? 'stump' : prop.kind === 'npc' ? `npc-${prop.id}`
        : prop.kind === 'board' && this.state.community.restored ? 'restored-board' : prop.kind
      this.scenery.set(key, this.add.image(x, y, texture).setOrigin(0.5, 1).setDepth(y))
    }
  }

  private readonly walkable = (x: number, y: number) => {
    return this.blocked[y]?.[x] === false
  }

  private frontX() { return Math.floor(this.player.sprite.x / TILE) + this.player.facing.x }
  private frontY() { return Math.floor(this.player.sprite.y / TILE) + this.player.facing.y }

  private updateTarget(force = false) {
    const x = this.frontX()
    const y = this.frontY()
    if (!force && x === this.lastFrontX && y === this.lastFrontY) return
    this.lastFrontX = x
    this.lastFrontY = y
    this.target.setPosition(x * TILE, y * TILE).setVisible(this.map.tiles[y]?.[x] !== undefined)
    const kind = this.props.get(pointKey(x, y))?.kind
    const crop = this.state.place === 'farm' && ready(this.state.farm.plots[pointKey(x, y)])
    const label = kind === 'mineDoor' ? 'Enter' : kind === 'mineExit' ? 'Leave' : kind === 'ladder' ? 'Descend'
      : kind === 'rock' && this.state.gear.selected === 'pickaxe' ? 'Mine' : kind === 'houseDoor' ? 'Enter' : kind === 'return' ? 'Exit'
      : kind === 'bed' ? 'Sleep' : kind === 'shipping' ? 'Ship' : kind === 'npc' ? 'Talk'
      : kind === 'board' ? 'Read' : kind === 'farmGate' || kind === 'villageGate' ? 'Travel'
      : crop ? 'Harvest' : 'Use'
    if (ui.action.textContent !== label) ui.action.textContent = label
  }

  private act() {
    if (ui.paused || this.leaving) return
    const prop = this.props.get(pointKey(this.frontX(), this.frontY()))
    if (prop?.kind === 'mineDoor') this.mineEntrance()
    else if (prop?.kind === 'mineExit') this.travel('farm', 34, 12)
    else if (prop?.kind === 'ladder') this.descend()
    else if (this.state.place === 'mine') this.mineAction(prop)
    else if (prop?.kind === 'houseDoor') this.travel('house', 8, 9)
    else if (prop?.kind === 'return') this.travel('farm', 8, 9)
    else if (prop?.kind === 'bed') this.sleep(false)
    else if (prop?.kind === 'villageGate') this.travel('village', 3, 12)
    else if (prop?.kind === 'farmGate') this.travel('farm', 38, 12)
    else if (prop?.kind === 'shipping') shippingPanel(this.state, () => ui.close(), () => this.updateGear())
    else if (prop?.kind === 'npc' && isNpc(prop.id)) {
      const portrait = this.textures.get(`portrait-${prop.id}`).getSourceImage() as HTMLCanvasElement
      dialogue(this.state, prop.id, portrait.toDataURL(), () => ui.close(), () => this.updateGear())
    }
    else if (prop?.kind === 'board') {
      restoration(this.state, () => ui.close(), () => { this.updateGear(); this.save() }, () => {
        this.scenery.get(pointKey(prop.x, prop.y))?.setTexture('restored-board')
        audio.play('win')
        this.feedback.burst('pickup', prop.x * TILE + 8, prop.y * TILE + 8)
        ending(() => ui.close())
      })
    }
    else if (this.state.place === 'farm') {
      if (this.time.now < this.nextAction) return
      const x = this.frontX(), y = this.frontY()
      const key = pointKey(x, y)
      const tile = this.map.tiles[y]?.[x]
      const target = prop?.kind === 'tree' ? 'tree' : tile === Tile.Soil ? 'soil'
        : tile === Tile.Water || tile === Tile.WaterEdge ? 'water' : 'other'
      const result = fieldAction(this.state, key, target)
      if (result.cooldown) this.nextAction = this.time.now + result.cooldown
      if (result.effect) {
        if (result.effect === 'wood' && prop) {
          this.scenery.get(key)?.destroy()
          this.scenery.delete(key)
          this.props.delete(key)
          this.blocked[y][x] = false
          this.addProp(prop)
        }
        if (target === 'soil') this.drawPlot(key, x, y)
        this.updateGear()
        this.updateTarget(true)
        audio.play(result.effect)
        this.feedback.burst(result.effect, x * TILE + 8, y * TILE + 8,
          result.effect === 'pickup' || result.effect === 'wood' ? result.message : undefined)
      }
      ui.toast(result.message)
    } else ui.toast(this.state.place === 'house' ? 'Face the bed to sleep or the doorway to go outside.'
      : 'Face a villager to talk or the board to make a donation.')
  }

  private travel(place: Place, x: number, y: number) {
    this.leaving = true
    this.state.place = place
    this.state.position = { x, y }
    audio.play('travel')
    const saved = writeSave(browserStorage, this.state, this.slot)
    const data: Arrival = { state: this.state, slot: this.slot, elapsed: this.elapsed, note: saved ? this.arrivalNote : 'Save storage is unavailable.', report: this.pendingReport }
    this.arrivalNote = ''
    this.pendingReport = undefined
    this.scene.start(WORLD_SCENES[place], data)
  }

  private scheduleNpc() {
    for (const id of NPC_IDS) {
      const [x, y] = npcData(id).schedule[scheduleSlot(this.state.clock.minute)]
      if (Math.floor(this.player.sprite.x / TILE) === x && Math.floor(this.player.sprite.y / TILE) === y) continue
      const key = pointKey(x, y)
      for (const [oldKey, prop] of this.props) {
        if (prop.kind !== 'npc' || prop.id !== id || oldKey === key) continue
        this.scenery.get(oldKey)?.destroy()
        this.scenery.delete(oldKey)
        this.props.delete(oldKey)
        this.blocked[prop.y][prop.x] = false
      }
      if (!this.props.has(key)) this.addProp({ kind: 'npc', x, y, id })
    }
  }

  private addWayfinding() {
    const signs = this.state.place === 'farm'
      ? [[8, 5, 'COTTAGE'], [10, 10, 'SHIP'], [34, 8, 'MINE'], [39, 11, 'VILLAGE']]
      : this.state.place === 'village'
        ? [[2, 11, 'FARM'], [10, 5, 'GENERAL STORE'], [25, 5, 'FORGE'], [18, 9, 'RESTORATION']]
        : this.state.place === 'mine' ? [[2, 8, 'EXIT']] : []
    for (const [x, y, label] of signs as [number, number, string][]) {
      this.add.text(x * TILE + 8, y * TILE + 9, label, {
        fontFamily: 'monospace', fontSize: 7, color: '#f8ddb2', backgroundColor: '#263b3b', padding: { x: 2, y: 1 },
      }).setOrigin(0.5).setDepth(2200)
    }
  }

  private mineEntrance() {
    const content = element('div', 'stack')
    const go = (floor: number) => {
      enterFloor(this.state.mine, floor)
      this.travel('mine', 3, 9)
    }
    content.append(button('Enter floor 1', () => go(1), 'primary'))
    for (const floor of [5, 10, 15]) {
      if (this.state.mine.checkpoint >= floor) content.append(button(`Elevator · Floor ${floor}`, () => go(floor)))
    }
    const close = () => ui.close()
    content.append(button('Back', close))
    ui.onBack = close
    ui.panel('Hollow Mine', 'A ladder is hiding under a rock on every floor.', content)
  }

  private descend() {
    if (this.state.mine.floor === FINAL_FLOOR) {
      ui.toast('You found the deepest seam in the Hollow.')
      return
    }
    const floor = this.state.mine.floor + 1
    const prior = this.state.mine.checkpoint
    enterFloor(this.state.mine, floor)
    if (this.state.mine.checkpoint > prior) this.arrivalNote = `Elevator checkpoint unlocked · Floor ${floor}`
    this.travel('mine', 3, 9)
  }

  private drawRock(id: string) {
    const rock = this.mineFloor?.rocks.find(candidate => candidate.id === id)
    if (!rock) return
    this.scenery.get(id)?.destroy()
    this.scenery.delete(id)
    this.props.delete(id)
    this.blocked[rock.y][rock.x] = false
    const hit = floorState(this.state.mine).damage[id] ?? 0
    if (hit >= rock.hardness) {
      if (rock.ladder) this.addProp({ kind: 'ladder', x: rock.x, y: rock.y })
      return
    }
    const prop: Prop = { kind: 'rock', x: rock.x, y: rock.y, id }
    this.props.set(id, prop)
    this.blocked[rock.y][rock.x] = true
    const y = rock.y * TILE + 8
    this.scenery.set(id, this.add.image(rock.x * TILE + 8, y, `rock-${rock.loot}-${Number(hit > 0)}`).setDepth(y))
  }

  private mineAction(prop?: Prop) {
    if (this.time.now < this.nextAction) return
    if (this.state.gear.selected === 'sword') {
      this.nextAction = this.time.now + 340
      const message = this.mineActors?.swing(this.player)
      if (message) ui.toast(message)
      audio.play('swing')
      const sword = this.slash
      if (!sword) return
      sword.clear().lineStyle(2, 0xfbe0a4, .9).beginPath()
      const facing = this.player.facing
      const p = this.player.sprite
      const center = Math.atan2(facing.y, facing.x)
      sword.arc(p.x, p.y, 19, center - 0.7, center + 0.7).strokePath()
      this.slashUntil = this.time.now + 120
      this.feedback.burst('swing', p.x + facing.x * 14, p.y + facing.y * 14)
      return
    }
    const rock = prop?.id && this.mineFloor?.rocks.find(candidate => candidate.id === prop.id)
    if (!rock) { ui.toast('Use the pickaxe on rocks or the sword on creatures.'); return }
    const result = mineRock(this.state, rock)
    if (result.cooldown) this.nextAction = this.time.now + result.cooldown
    if (result.effect) {
      this.drawRock(rock.id)
      this.updateTarget(true)
      this.updateGear()
      audio.play(result.effect === 'pickup' ? 'pickup' : 'stone')
      this.feedback.burst('stone', rock.x * TILE + 8, rock.y * TILE + 8,
        result.effect === 'pickup' && !rock.ladder ? result.message : undefined)
      this.cameras.main.shake(85, 0.002)
    }
    ui.toast(result.message)
  }

  private mineDamage(damage: number) {
    this.state.mine.health = Math.max(0, this.state.mine.health - damage)
    this.updateGear()
    audio.play('hurt')
    this.feedback.burst('hurt', this.player.sprite.x, this.player.sprite.y, `−${damage}`)
    this.cameras.main.shake(110, 0.004)
    if (this.state.mine.health === 0) {
      const loss = minePassOut(this.state)
      this.arrivalNote = `You passed out in the mine and lost ${loss}g.`
      this.travel('farm', 34, 12)
    }
  }

  private updateGear() {
    const gear = this.state.gear
    ui.tools.textContent = TOOL_NAMES[gear.selected]
    ui.tools.setAttribute('aria-label', `Cycle tool · ${TOOL_NAMES[gear.selected]} selected`)
    ui.caption.textContent = gear.selected === 'seed' ? `${cropData(gear.seed).label} seeds`
      : gear.selected === 'water' ? `${gear.water}/${CAPACITY[gear.tiers.water]} water` : ''
    ui.caption.hidden = !ui.caption.textContent
    this.health.value = this.state.mine.health
    this.healthText.textContent = `Health ${this.state.mine.health}`
    this.gold.textContent = `${this.state.wallet.gold}g`
    this.energy.value = this.state.energy
    this.energyText.textContent = `Stamina ${this.state.energy}`
  }

  private redrawPlots() {
    if (this.state.place !== 'farm') return
    for (const key of Object.keys(this.state.farm.plots)) {
      const [x, y] = key.split(',').map(Number)
      if (this.map.tiles[y]?.[x] === Tile.Soil) this.drawPlot(key, x, y)
    }
  }

  private drawPlot(key: string, x: number, y: number) {
    for (const image of this.plots.get(key) ?? []) image.destroy()
    const plot = this.state.farm.plots[key]
    if (!plot) return
    const left = x * TILE
    const top = y * TILE
    const wet = plot.wet || this.state.clock.weather === 'Rain'
    const images = [this.add.image(left, top, wet ? 'tilled-wet' : 'tilled').setOrigin(0).setDepth(-1.5)]
    if (plot.crop) {
      const crop = cropData(plot.crop)
      const stage = Math.min(3, Math.floor(plot.age / crop.days * 3))
      const texture = plot.dead ? 'crop-dead' : `crop-${plot.crop}-${stage}`
      images.push(this.add.image(left, top, texture).setOrigin(0).setDepth(-1.25))
    }
    this.plots.set(key, images)
  }

  private drawRain(delta: number) {
    const rain = this.rain!
    this.rainPhase = (this.rainPhase + delta / 9) % (HEIGHT + 24)
    rain.clear().lineStyle(1, 0xafd6dc, 0.26)
    for (let i = 0; i < 32; i++) {
      const y = (this.rainPhase + i * 47) % (HEIGHT + 24) - 12
      const x = (i * 73 - y / 3 + WIDTH) % WIDTH
      rain.lineBetween(x, y, x - 3, y + 8)
    }
  }

  private updateTutorial() {
    const { day } = this.state.clock
    let message = ''
    if (day <= 3) {
      if (this.state.place === 'farm') {
        message = day === 1 ? 'Till, plant, and water the garden. Sleep in the cottage.'
          : day === 2 ? 'Water crops on sunny days. Refill the can at the pond.'
            : 'Ship harvests by the cottage. Follow the east path to the village.'
      } else if (this.state.place === 'house') message = 'Face the bed to advance to tomorrow.'
      else if (this.state.place === 'mine') message = 'Cycle to the pickaxe or sword. Look for a buried ladder.'
      else message = 'Talk to villagers. Check the restoration board in the square.'
    }
    ui.guidance.hidden = !message
    ui.guidance.textContent = message
  }

  private updateClock() {
    const clock = this.state.clock
    const date = calendar(clock.day)
    this.clockText.textContent = `${date.season} ${date.dayOfSeason} · ${formatTime(clock.minute)} · ${clock.weather}`
    this.tint.setAlpha(this.state.place === 'mine' || this.state.place === 'house' ? 0 : eveningTint(clock.minute) + (clock.weather === 'Rain' ? 0.10 : 0))
  }

  private sleep(forced: boolean) {
    audio.play('sleep')
    const report = finishDay(this.state, forced)
    this.updateTutorial()
    this.updateGear()
    this.elapsed = 0
    if (forced) {
      this.pendingReport = report
      this.travel('house', 5, 5)
      return
    }
    if (!this.save()) ui.toast('The save could not be written.')
    this.updateClock()
    this.showReport(report)
  }

  private showReport(report: DayReport) {
    const date = calendar(this.state.clock.day)
    const content = element('div', 'stack')
    content.append(element('p', 'report-line', report.forced
      ? 'You passed out at 2:00 AM and woke with 15 less stamina.'
      : 'You slept through the night and recovered all your stamina.'))
    content.append(element('p', 'report-line', `Today’s weather is ${report.weather.toLowerCase()}.`))
    if (report.shipping.count) {
      content.append(element('p', 'report-line', `You shipped ${report.shipping.count} items and earned ${report.shipping.gold}g.`))
    }
    const close = () => ui.close()
    content.append(button('Start the day', close, 'primary'))
    ui.onBack = close
    ui.panel(`Good morning · ${date.season} ${date.dayOfSeason}`, `Year ${date.year}`, content)
  }

  private save() {
    this.state.position = {
      x: Math.floor(this.player.sprite.x / TILE),
      y: Math.floor(this.player.sprite.y / TILE),
    }
    return writeSave(browserStorage, this.state, this.slot)
  }

  private readonly saveOnPageHide = () => { if (!this.leaving) this.save() }

  private pause() {
    const resume = () => ui.close()
    ui.onBack = resume
    const options = element('div', 'stack')
    options.append(button('Resume', resume, 'primary'),
      button('Quest log', () => questPanel(this.state, () => this.pause())),
      button('Backpack', () => bagPanel(this.state, () => this.pause(), () => this.updateGear())),
      button('Settings', () => ui.settingsPanel(() => this.pause())),
      button('Save', () => ui.toast(this.save() ? 'Farm saved.' : 'The save could not be written.')),
      button('Save & quit to menu', () => {
        const saved = this.save()
        this.leaving = true
        this.scene.start('Menu', { note: saved ? undefined : 'Your progress could not be saved.' })
      }))
    ui.panel('Paused', '', options)
  }
}

export class Farm extends World { constructor() { super(WORLD_SCENES.farm) } }
export class House extends World { constructor() { super(WORLD_SCENES.house) } }
export class MineScene extends World { constructor() { super(WORLD_SCENES.mine) } }
export class Village extends World { constructor() { super(WORLD_SCENES.village) } }
