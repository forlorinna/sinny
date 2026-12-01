import type { Place } from '../data/maps'
import type { Settings } from './save'

const MELODIES = {
  menu: [60, 64, 67, 71, 67, 64, 65, 69, 72, 69, 67, 64, 62, 65, 67, 55],
  farm: [60, 64, 67, 72, 67, 64, 62, 64, 65, 69, 72, 76, 72, 69, 67, 64],
  village: [62, 66, 69, 73, 74, 69, 66, 69, 67, 71, 74, 78, 76, 74, 69, 66],
  house: [57, 60, 64, 67, 64, 60, 59, 60, 55, 59, 62, 65, 62, 59, 55, 52],
  mine: [48, 55, 60, 51, 58, 63, 48, 55, 46, 53, 58, 49, 56, 61, 46, 53],
} satisfies Record<Place | 'menu', number[]>

const SFX = {
  click: [72], soil: [47, 40], water: [66, 72, 79], wood: [46, 43, 38],
  pickup: [67, 72, 79], stone: [57, 50], swing: [77, 65], hurt: [53, 43],
  step: [55], travel: [55, 60, 67], sleep: [67, 64, 60], win: [60, 64, 67, 72, 76, 84],
} as const

type Cue = keyof typeof SFX

class Soundscape {
  private audio?: AudioContext
  private musicBus?: GainNode
  private sfxBus?: GainNode
  private settings?: Settings
  private timer?: number
  private step = 0
  private next = 0
  private area: Place | 'menu' = 'menu'

  bind(settings: Settings) {
    this.settings = settings
    const activate = () => this.activate()
    document.addEventListener('pointerdown', activate, { passive: true })
    document.addEventListener('keydown', activate)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.audio?.suspend().catch(() => {})
      else void this.audio?.resume().catch(() => {})
    })
  }

  private activate() {
    try {
      if (!this.audio) {
        const audio = new AudioContext()
        this.audio = audio
        this.musicBus = audio.createGain()
        this.sfxBus = audio.createGain()
        this.musicBus.connect(audio.destination)
        this.sfxBus.connect(audio.destination)
        this.mix()
      }
      if (this.audio.state !== 'running') void this.audio.resume().catch(() => {})
      if (this.timer === undefined) this.timer = window.setInterval(() => this.fillMusic(), 100)
    } catch {
      // Audio is optional on devices without a usable WebAudio context.
    }
  }

  mix() {
    if (!this.audio || !this.settings || !this.musicBus || !this.sfxBus) return
    const now = this.audio.currentTime
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.25, now, 0.035)
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx * 0.43, now, 0.025)
  }

  music(area: Place | 'menu') {
    if (area === this.area) return
    this.area = area
    this.step = 0
    this.next = 0
  }

  play(cue: Cue) {
    if (!this.audio || !this.sfxBus || this.audio.state !== 'running' || !this.settings?.sfx) return
    const notes = SFX[cue]
    notes.forEach((note, i) => this.voice(this.sfxBus!, note,
      this.audio!.currentTime + i * (cue === 'win' ? 0.13 : 0.055),
      cue === 'win' ? 0.23 : 0.10, cue === 'hurt' || cue === 'stone' ? 'triangle' : 'sine', 0.27))
  }

  private fillMusic() {
    const audio = this.audio
    const bus = this.musicBus
    if (!audio || !bus || !this.settings?.music || audio.state !== 'running' || document.hidden) return
    const melody = MELODIES[this.area]
    const interval = this.area === 'mine' ? 0.43 : this.area === 'house' ? 0.38 : 0.31
    if (this.next < audio.currentTime) this.next = audio.currentTime + 0.025
    while (this.next < audio.currentTime + 0.18) {
      const note = melody[this.step]
      this.voice(bus, note, this.next, interval * 0.92, this.area === 'mine' ? 'sine' : 'triangle', 0.25)
      if (this.step % 4 === 0) this.voice(bus, note - 12, this.next, interval * 2.2, 'sine', 0.18)
      this.step = (this.step + 1) % melody.length
      this.next += interval
    }
  }

  private voice(bus: GainNode, note: number, start: number, duration: number, kind: OscillatorType, volume: number) {
    const audio = this.audio!
    const oscillator = audio.createOscillator()
    const envelope = audio.createGain()
    oscillator.type = kind
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.016)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    oscillator.connect(envelope).connect(bus)
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
    oscillator.start(start)
    oscillator.stop(start + duration + 0.005)
  }
}

export const audio = new Soundscape()
