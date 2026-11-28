/**
 * Soft sounds for the landing page, made in the browser with the Web Audio API (no audio files).
 * Notes come from one pentatonic scale, so any order of hovers sounds calm together.
 * Browsers only allow sound after a click or key press, so nothing plays before the first one.
 */
import { storage } from '../api/storage'

const KEY = 'ledger.sound'
// D major pentatonic, D4 to B5.
const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77]

type State = 'locked' | 'on' | 'off'
let ctx: AudioContext | null = null
let master: GainNode | null = null
let wanted = storage.get(KEY) !== 'off'
const listeners = new Set<() => void>()
const last: Record<string, number> = {}

function state(): State {
  if (!wanted) return 'off'
  return ctx && ctx.state === 'running' ? 'on' : 'locked'
}
const emit = () => listeners.forEach((l) => l())

/** A short burst of fading noise, used as a small room echo. */
function makeImpulse(c: AudioContext, seconds: number) {
  const length = Math.floor(c.sampleRate * seconds)
  const buffer = c.createBuffer(2, length, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2)
  }
  return buffer
}

function start() {
  if (!wanted) return
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = 0.55
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = 3400
    const dry = ctx.createGain()
    dry.gain.value = 0.7
    const wet = ctx.createGain()
    wet.gain.value = 0.32
    const echo = ctx.createConvolver()
    echo.buffer = makeImpulse(ctx, 2.4)
    master.connect(tone)
    tone.connect(dry).connect(ctx.destination)
    tone.connect(echo).connect(wet).connect(ctx.destination)
    ctx.onstatechange = emit
  }
  void ctx.resume().then(emit)
}

/** One soft bell-like note. */
function bell(freq: number, { gain = 0.05, decay = 1.5, delay = 0, bright = 1 } = {}) {
  if (!ctx || !master || ctx.state !== 'running') return
  const t = ctx.currentTime + delay
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(gain, t + 0.012)
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
  env.connect(master)
  // A pure tone plus quiet overtones gives a glassy, rounded sound.
  const partials: [number, number][] = [
    [1, 1],
    [2, 0.22 * bright],
    [3.01, 0.06 * bright],
  ]
  for (const [ratio, level] of partials) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq * ratio
    const g = ctx.createGain()
    g.gain.value = level
    osc.connect(g).connect(env)
    osc.start(t)
    osc.stop(t + decay + 0.05)
  }
}

/** Skips a sound if the same kind played a moment ago, so fast sweeps do not pile up. */
function allow(kind: string, gapMs: number) {
  const now = performance.now()
  if (now - (last[kind] ?? 0) < gapMs) return false
  last[kind] = now
  return true
}

export const sound = {
  state,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  /** Called on any click or key press. Starts audio if the visitor has not turned it off. */
  unlock: start,
  toggle() {
    wanted = state() !== 'on'
    storage.set(KEY, wanted ? 'on' : 'off')
    if (wanted) start()
    else void ctx?.suspend()
    emit()
  },

  /** Pointer moved onto an object in the model. x runs across the campus from about -11 to 11. */
  hover(x: number, kind: 'room' | 'prop', status: 'free' | 'booked' | null) {
    if (!allow('hover', 55)) return
    const i = Math.max(0, Math.min(SCALE.length - 1, Math.round(((x + 11) / 22) * (SCALE.length - 1))))
    if (kind === 'prop') return bell(SCALE[Math.min(SCALE.length - 1, i + 2)] * 2, { gain: 0.018, decay: 0.7, bright: 0.4 })
    if (status === 'booked') return bell(SCALE[i] / 2, { gain: 0.045, decay: 1.2, bright: 0.3 })
    bell(SCALE[i], { gain: status === 'free' ? 0.055 : 0.045, decay: 1.6 })
  },
  /** A very quiet tick for buttons and links. */
  tick() {
    if (allow('tick', 90)) bell(1318.5, { gain: 0.012, decay: 0.25, bright: 0 })
  },
  /** The time slider moved by one hour. */
  step(hour: number) {
    if (allow('step', 40)) bell(SCALE[(hour - 8) % SCALE.length], { gain: 0.025, decay: 0.5, bright: 0.2 })
  },
  /** The letter reached the next signer. */
  signed() {
    bell(SCALE[3], { gain: 0.05, decay: 1.6 })
    bell(SCALE[5], { gain: 0.035, decay: 1.8, delay: 0.09 })
  },
  /**
   * The windows light up at the end of the page: a slow, warm pad that swells in and fades out,
   * with a filter that opens like light spreading. No click or ping at the start.
   */
  nightfall() {
    if (!ctx || !master || ctx.state !== 'running') return
    const t = ctx.currentTime
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 0.7
    filter.frequency.setValueAtTime(260, t)
    filter.frequency.exponentialRampToValueAtTime(2200, t + 2.6)
    filter.frequency.exponentialRampToValueAtTime(700, t + 6.5)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(0.06, t + 1.8)
    env.gain.setValueAtTime(0.06, t + 2.8)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 7)
    filter.connect(env).connect(master)
    // D major add9, spread low to high, each voice doubled and slightly detuned for warmth.
    for (const f of [146.83, 220, 293.66, 369.99, 659.25]) {
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator()
        osc.type = f < 300 ? 'triangle' : 'sine'
        osc.frequency.value = f
        osc.detune.value = detune
        const g = ctx.createGain()
        g.gain.value = f > 600 ? 0.25 : 0.5
        osc.connect(g).connect(filter)
        osc.start(t)
        osc.stop(t + 7.2)
      }
    }
    // A few soft glints as the windows come on one by one.
    ;[0.9, 1.5, 2.2, 3.0].forEach((d, n) => bell(SCALE[[5, 7, 6, 9][n]], { gain: 0.016, decay: 1.8, delay: d, bright: 0.2 }))
  },
  /** The space is booked: a small rising chord. */
  booked() {
    ;[SCALE[0], SCALE[2], SCALE[3], SCALE[5]].forEach((f, n) => bell(f, { gain: 0.045, decay: 2.2, delay: n * 0.11 }))
  },
}
