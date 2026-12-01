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
  node.addEventListener('click', onPress)
  return node
}

export function heading(title: string, subtitle = '') {
  const header = element('header', 'panel-heading')
  header.append(element('h2', '', title))
  if (subtitle) header.append(element('p', '', subtitle))
  return header
}

export class Interface {
  readonly settings = readSettings(localStorage)
  readonly keys = new Set<string>()
  readonly hud = element('div', 'hud')
  readonly identity = element('div', 'identity')
  readonly stats = element('div', 'stats')
  readonly action = button('Use', () => this.onAction(), 'action')
  readonly tools = button('Tool', () => this.onCycle(), 'control')
  readonly menu = button('Menu', () => this.onMenu(), 'control')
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
    this.hud.append(this.identity, this.stats)
    this.joystick.setAttribute('aria-label', 'Movement joystick')
    this.joystick.append(this.thumb)
    const right = element('div', 'right-controls')
    right.append(this.menu, this.tools, this.action)
    this.controls.append(this.joystick, right)
    this.notice.setAttribute('role', 'status')
    this.root.append(this.hud, this.controls, this.notice, this.overlay)
    this.joystick.addEventListener('pointerdown', event => {
      if (this.pointer !== null) return
      this.pointer = event.pointerId
      this.joystick.setPointerCapture(event.pointerId)
      this.follow(event)
    })
    this.joystick.addEventListener('pointermove', event => this.follow(event))
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.joystick.addEventListener(event, () => this.reset())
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
    const label = element('label', 'setting', 'Volume')
    const range = element('input')
    Object.assign(range, { type: 'range', min: 0, max: 100, value: this.settings.volume * 100 })
    range.addEventListener('input', () => {
      this.settings.volume = Number(range.value) / 100
      this.saveSettings()
    })
    label.append(range)
    content.append(label, button('Back', back))
    this.onBack = back
    this.panel('Settings', '', content)
  }

  saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings))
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
    this.pointer = null
    this.x = this.y = 0
    this.keys.clear()
    this.thumb.style.transform = ''
  }
}

export const ui = new Interface(document.getElementById('interface')!)
