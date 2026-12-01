import { audio } from '../systems/audio'
import { browserStorage } from '../util/storage'
import { readSettings, SETTINGS_KEY } from '../systems/save'

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K, className = '', content = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.textContent = content
  return node
}

export function button(label: string, onPress: () => void, kind = '') {
  const node = element('button', kind, label)
  node.type = 'button'
  node.addEventListener('click', () => { audio.play('click'); onPress() })
  return node
}

function gameplayButton(label: string, onPress: () => void, kind: string) {
  const control = element('button', kind, label)
  control.type = 'button'
  let secondaryPointer: number | null = null
  const activate = () => { audio.play('click'); onPress() }
  control.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || event.isPrimary) return
    secondaryPointer = event.pointerId
    control.setPointerCapture(event.pointerId)
  })
  control.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch' && !event.isPrimary && event.pointerId === secondaryPointer) {
      event.preventDefault()
      activate()
    }
  })
  control.addEventListener('click', event => {
    if (!(event instanceof PointerEvent) || event.pointerId !== secondaryPointer) activate()
  })
  return control
}

export function heading(title: string, subtitle = '') {
  const header = element('header', 'panel-heading')
  header.append(element('h2', '', title))
  if (subtitle) header.append(element('p', '', subtitle))
  return header
}

export class Interface {
  readonly settings = readSettings(browserStorage)
  readonly keys = new Set<string>()
  readonly hud = element('div', 'hud')
  readonly caption = element('div', 'caption')
  readonly guidance = element('div', 'guidance')
  readonly identity = element('div', 'identity')
  readonly stats = element('div', 'stats')
  readonly action = gameplayButton('Use', () => this.onAction(), 'action')
  readonly tools = gameplayButton('Tool', () => this.onCycle(), 'control')
  readonly menu = gameplayButton('Menu', () => this.onMenu(), 'control')
  readonly joystick = element('div', 'joystick')
  readonly thumb = element('div', 'thumb')
  readonly notice = element('div', 'notice')
  readonly overlay = element('div', 'overlay')
  readonly controls = element('div', 'controls')
  x = 0
  y = 0
  onAction = () => {}
  onCycle = () => {}
  onMenu = () => {}
  onBack = () => {}
  private pointer: number | null = null
  private timer = 0

  constructor(readonly root: HTMLElement) {
    const left = element('div', 'hud-left')
    left.append(this.identity, this.caption, this.guidance)
    this.hud.append(left, this.stats)
    this.applySettings()
    audio.bind(this.settings)
    this.joystick.setAttribute('aria-label', 'Movement joystick')
    this.joystick.append(this.thumb)
    const right = element('div', 'right-controls')
    right.append(this.menu, this.tools, this.action)
    this.controls.append(this.joystick, right)
    this.notice.setAttribute('role', 'status')
    this.root.append(this.hud, this.controls, this.notice, this.overlay)
    this.showGame(false)
    this.close()
    this.joystick.addEventListener('pointerdown', event => {
      if (this.pointer !== null) return
      this.pointer = event.pointerId
      this.joystick.setPointerCapture(event.pointerId)
      this.follow(event)
    })
    this.joystick.addEventListener('pointermove', event => this.follow(event))
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.joystick.addEventListener(event, released => {
        if ((released as PointerEvent).pointerId === this.pointer) this.resetPointer()
      })
    }
    document.addEventListener('keydown', event => {
      const key = event.key.toLowerCase()
      if (!['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'e', 'q', 'escape'].includes(key)) return
      if (event.target instanceof HTMLInputElement && key !== 'escape') return
      event.preventDefault()
      this.keys.add(key)
      if (event.repeat) return
      if (key === 'escape') this.paused ? this.onBack() : this.onMenu()
      if (!this.paused && key === 'e') this.onAction()
      if (!this.paused && key === 'q') this.onCycle()
    })
    document.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()))
    window.addEventListener('blur', () => this.reset())
  }

  get paused() {
    return !this.overlay.hidden
  }

  showGame(active: boolean) {
    this.hud.hidden = !active
    this.controls.hidden = !active
    this.notice.hidden = true
  }

  panel(title: string, subtitle: string, content: HTMLElement, kind = '') {
    this.reset()
    const panel = element('section', `panel ${kind}`)
    panel.setAttribute('aria-label', title)
    panel.append(heading(title, subtitle), content)
    this.overlay.replaceChildren(panel)
    this.overlay.hidden = false
    return panel
  }

  close() {
    this.overlay.hidden = true
    this.overlay.replaceChildren()
  }

  toast(message: string) {
    this.notice.textContent = message
    this.notice.hidden = false
    window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => { this.notice.hidden = true }, 2600)
  }

  settingsPanel(back: () => void) {
    const content = element('div', 'stack')
    const rangeSetting = (caption: string, min: number, max: number, value: number, changed: (n: number) => void) => {
      const label = element('label', 'setting', caption)
      const range = element('input')
      Object.assign(range, { type: 'range', min, max, value })
      range.addEventListener('input', () => { changed(Number(range.value)); this.saveSettings() })
      label.append(range)
      return label
    }
    const handed = element('label', 'setting checkbox', 'Left-handed controls')
    const toggle = element('input')
    Object.assign(toggle, { type: 'checkbox', checked: this.settings.leftHanded })
    toggle.addEventListener('change', () => { this.settings.leftHanded = toggle.checked; this.saveSettings() })
    handed.append(toggle)
    content.append(
      rangeSetting('Music volume', 0, 100, this.settings.music * 100, n => { this.settings.music = n / 100 }),
      rangeSetting('Effects volume', 0, 100, this.settings.sfx * 100, n => { this.settings.sfx = n / 100 }),
      rangeSetting('Joystick size', 75, 125, this.settings.joystick, n => { this.settings.joystick = n }),
      rangeSetting('Seconds per 10 game minutes', 2, 15, this.settings.tickMs / 1000, n => { this.settings.tickMs = n * 1000 }),
      handed, button('Back', back),
    )
    this.onBack = back
    this.panel('Settings', '', content)
  }

  private applySettings() {
    this.root.style.setProperty('--joystick-size', `${this.settings.joystick / 100}`)
    this.root.classList.toggle('left-handed', this.settings.leftHanded)
    audio.mix()
  }

  saveSettings() {
    this.applySettings()
    try {
      browserStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings))
    } catch {
      this.toast('Settings could not be saved.')
    }
  }

  private follow(event: PointerEvent) {
    if (event.pointerId !== this.pointer) return
    const box = this.joystick.getBoundingClientRect()
    const reach = box.width * 0.32
    const dx = (event.clientX - box.left - box.width / 2) / reach
    const dy = (event.clientY - box.top - box.height / 2) / reach
    const length = Math.hypot(dx, dy)
    this.x = dx / Math.max(1, length)
    this.y = dy / Math.max(1, length)
    this.thumb.style.transform = `translate(${this.x * reach}px, ${this.y * reach}px)`
  }

  private reset() {
    this.resetPointer()
    this.keys.clear()
  }

  private resetPointer() {
    this.pointer = null
    this.x = this.y = 0
    this.thumb.style.transform = ''
  }
}

export const ui = new Interface(document.getElementById('interface')!)
