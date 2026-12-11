/**
 * themeFx — how the page changes between light and dark when the cord is pulled.
 *
 * Four flips, taken in turn (the next one is remembered per device):
 *   shatter  the old page cracks from the cord and falls away in shards
 *   silk     the new theme drapes down like a silk sheet, pulled lowest at the cord
 *   ripple   the new theme spreads from the cord as a wobbling pond ripple
 *   pour     the new theme pours out of the cord and fills the page from the floor up
 *
 * Each flip is a View Transition: the browser photographs the old page, the
 * theme is swapped underneath, and the photograph is clipped / masked away so
 * the REAL new page shows through (not a coloured wipe). Browsers without View
 * Transitions get a short fade; reduced-motion gets an instant swap.
 *
 * Also here: flashlight mode — the room goes dark and a torch beam follows the
 * pointer (or finger). Compositor-only: one big gradient square moved by transform.
 *
 * Framework-free on purpose; the same file lives in Inchstone and the portfolio.
 */

export type FlipStyle = 'shatter' | 'silk' | 'ripple' | 'pour'
export const FLIP_STYLES: FlipStyle[] = ['shatter', 'silk', 'ripple', 'pour']
export const FLIP_LABEL: Record<FlipStyle, string> = {
  shatter: 'Glass shatter',
  silk: 'Silk pull',
  ripple: 'Pond ripple',
  pour: 'Pour',
}

const NEXT_KEY = 'themefx-next'

/** The flip to use now; advances the turn for next time. */
export function takeFlipStyle(): FlipStyle {
  let i = 0
  try {
    i = (parseInt(localStorage.getItem(NEXT_KEY) || '0', 10) || 0) % FLIP_STYLES.length
    localStorage.setItem(NEXT_KEY, String((i + 1) % FLIP_STYLES.length))
  } catch {
    /* private mode: always the first */
  }
  return FLIP_STYLES[i]
}

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Phones and small screens: fewer shards, no blend modes. */
export const liteFx = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768)

type ViewTransition = { ready: Promise<void>; finished: Promise<void> }
type VTDocument = Document & { startViewTransition?: (update: () => void) => ViewTransition }

export interface FlipOptions {
  style: FlipStyle
  /** Where the flip starts (the cord's bead), in viewport px. */
  x: number
  y: number
  /** CSS custom property holding the page background as an "r g b" triple. */
  bgVar: string
}

const TOP = 2147483000 // above every app layer, below the browser's own UI

function cssRgb(varName: string): [number, number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
  const n = raw.split(/[\s,]+/).map(Number).filter((v) => !Number.isNaN(v))
  return n.length >= 3 ? [n[0], n[1], n[2]] : [128, 128, 128]
}
const rgb = (c: [number, number, number], a = 1) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${a})`
const isLightRgb = (c: [number, number, number]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 140

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeIn = (t: number) => t * t
const f2 = (v: number) => v.toFixed(2)

let busy = false

/**
 * Swap the theme with a flip. `apply` must change the theme synchronously.
 * Resolves when the flip has finished on screen.
 */
export function flipTheme(apply: () => void, o: FlipOptions): Promise<void> {
  const doc = document as VTDocument
  if (busy || reducedMotion()) {
    apply()
    return Promise.resolve()
  }
  const from = cssRgb(o.bgVar)
  if (!doc.startViewTransition) {
    apply()
    fadeFallback(from)
    return Promise.resolve()
  }

  busy = true
  const root = document.documentElement
  const cls = ['themefx', `themefx-${o.style}`]
  root.classList.add(...cls)
  const W = window.innerWidth
  const H = window.innerHeight
  const shards = o.style === 'shatter' ? makeShards(o.x, o.y, W, H, liteFx()) : []

  let vt: ViewTransition
  try {
    vt = doc.startViewTransition(() => {
      apply()
      // Drawn into the NEW page (it is live during the transition), so these
      // show through wherever the old photograph is cut away.
      if (o.style === 'shatter') dropShards(shards, from, W, H)
      if (o.style === 'ripple') pondRings(o.x, o.y, W, H, cssRgb(o.bgVar))
    })
  } catch {
    root.classList.remove(...cls)
    busy = false
    apply()
    return Promise.resolve()
  }

  let cleanupMask = () => {}
  vt.ready
    .then(() => {
      if (o.style === 'shatter') cleanupMask = runShatter(shards, W, H, from)
      else if (o.style === 'silk') animateNew(silkFrames(o.x / W), 1150)
      else if (o.style === 'ripple') animateNew(rippleFrames(o.x, o.y, W, H), 1100)
      else animateNew(pourFrames(o.x / W, o.y / H), 1500)
    })
    .catch(() => {})

  return vt.finished
    .catch(() => {})
    .finally(() => {
      cleanupMask()
      root.classList.remove(...cls)
      busy = false
    })
}

function animateNew(clipFrames: string[], duration: number) {
  document.documentElement.animate(
    { clipPath: clipFrames },
    { duration, easing: 'linear', fill: 'forwards', pseudoElement: '::view-transition-new(root)' },
  )
}

function fadeFallback(from: [number, number, number]) {
  const veil = document.createElement('div')
  veil.setAttribute('aria-hidden', 'true')
  veil.style.cssText = `position:fixed;inset:0;z-index:${TOP};pointer-events:none;background:${rgb(from)}`
  document.body.appendChild(veil)
  veil.animate({ opacity: [1, 0] }, { duration: 450, easing: 'ease-out' }).finished.finally(() => veil.remove())
}

/* ───────────────────────── silk ───────────────────────── */

/** A hem that falls from above the top to below the bottom, rippling, lowest under the cord. */
function silkFrames(cx: number): string[] {
  const F = 26
  const N = 30
  const cord = cx * 100
  const out: string[] = []
  for (let f = 0; f <= F; f++) {
    const t = f / F
    const p = easeInOut(t)
    const life = Math.sin(Math.PI * p) // 0 at both ends: the hem is straight when still
    const base = -16 + p * 134
    const pts = ['0% 0%', '100% 0%']
    for (let k = N; k >= 0; k--) {
      const x = (k / N) * 100
      const wave = 3.2 * life * Math.sin(x * 0.075 + t * 9)
      const tug = 11 * life * Math.exp(-Math.pow((x - cord) / 20, 2))
      pts.push(`${f2(x)}% ${f2(base + wave + tug)}%`)
    }
    out.push(`polygon(${pts.join(',')})`)
  }
  return out
}

/* ───────────────────────── pond ripple ───────────────────────── */

function rippleFrames(x: number, y: number, W: number, H: number): string[] {
  const F = 22
  const M = 60
  const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y))
  const out: string[] = []
  for (let f = 0; f <= F; f++) {
    const t = f / F
    const R = far * 1.12 * (1 - Math.pow(1 - t, 2.2))
    const wob = 0.07 * (1 - t)
    const pts: string[] = []
    for (let k = 0; k < M; k++) {
      const a = (k / M) * Math.PI * 2
      const r = R * (1 + wob * Math.sin(7 * a + t * 11) + wob * 0.5 * Math.sin(3 * a - t * 7))
      pts.push(`${f2(x + Math.cos(a) * r)}px ${f2(y + Math.sin(a) * r)}px`)
    }
    out.push(`polygon(${pts.join(',')})`)
  }
  return out
}

/** Rings that trail the ripple's edge across the new page, like water settling. */
function pondRings(x: number, y: number, W: number, H: number, bg: [number, number, number]) {
  const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y))
  const tone = isLightRgb(bg) ? '20 30 40' : '255 255 255'
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = `position:fixed;inset:0;z-index:${TOP};pointer-events:none;overflow:hidden`
  document.body.appendChild(layer)
  const d = far * 2
  const done: Promise<unknown>[] = []
  for (let i = 0; i < 4; i++) {
    const ring = document.createElement('div')
    ring.style.cssText = `position:absolute;left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px;border-radius:50%;box-shadow:inset 0 0 0 ${Math.max(1, 3 - i * 0.5)}px rgb(${tone} / ${0.28 - i * 0.05}), 0 0 24px rgb(${tone} / ${0.08});will-change:transform,opacity`
    layer.appendChild(ring)
    done.push(
      ring.animate(
        { transform: ['scale(0)', 'scale(1)'], opacity: [1, 0] },
        { duration: 1300 + i * 120, delay: 120 + i * 150, easing: 'cubic-bezier(0.3, 0.6, 0.35, 1)', fill: 'both' },
      ).finished,
    )
  }
  Promise.allSettled(done).then(() => layer.remove())
}

/* ───────────────────────── pour ───────────────────────── */

/**
 * A stream falls from the cord to the floor, then the new theme pools and rises
 * with a sloshing surface until the page is full. The stream is joined to the
 * pool by a zero-width seam so the polygon keeps the same point count each frame.
 */
function pourFrames(sx01: number, sy01: number): string[] {
  const F = 30
  const N = 26
  const sx = sx01 * 100
  const by = Math.max(0, sy01 * 100)
  const out: string[] = []
  for (let f = 0; f <= F; f++) {
    const t = f / F
    const hw = 0.25 + 1.1 * easeOut(clamp01(t / 0.22)) // stream half-width, % of width
    const tipFall = by + (104 - by) * easeIn(clamp01(t / 0.26))
    const q = clamp01((t - 0.24) / 0.76)
    const level = 103 - 118 * easeInOut(q)
    const amp = 2.4 * Math.sin(Math.PI * q)
    const surf = (x: number) =>
      level +
      amp * Math.sin(x * 0.09 + t * 13) +
      amp * 0.6 * Math.sin(x * 0.21 - t * 8) -
      3 * Math.sin(Math.PI * q) * Math.exp(-Math.pow((x - sx) / 7, 2)) // heap where the stream lands
    const xl = Math.max(0, sx - hw)
    const xr = Math.min(100, sx + hw)
    const tip = Math.min(tipFall, surf(sx))
    const pts: string[] = ['0% 110%']
    for (let k = 0; k <= N; k++) {
      const x = (k / N) * xl
      pts.push(`${f2(x)}% ${f2(surf(x))}%`)
    }
    const sm = surf(sx)
    pts.push(
      `${f2(sx)}% ${f2(sm)}%`,
      `${f2(sx)}% ${f2(tip)}%`,
      `${f2(xl)}% ${f2(tip)}%`,
      `${f2(xl)}% ${f2(by)}%`,
      `${f2(xr)}% ${f2(by)}%`,
      `${f2(xr)}% ${f2(tip)}%`,
      `${f2(sx)}% ${f2(tip)}%`,
      `${f2(sx)}% ${f2(sm)}%`,
    )
    for (let k = 0; k <= N; k++) {
      const x = xr + (k / N) * (100 - xr)
      pts.push(`${f2(x)}% ${f2(surf(x))}%`)
    }
    pts.push('100% 110%')
    out.push(`polygon(${pts.join(',')})`)
  }
  return out
}

/* ───────────────────────── glass shatter ───────────────────────── */

type Pt = [number, number]
interface Shard {
  poly: Pt[]
  ring: number
  cx: number
  cy: number
  onScreen: boolean
}

/** Impact-style break: rays out of the cord crossed by jittered rings. Shared vertices → no gaps. */
function makeShards(x: number, y: number, W: number, H: number, lite: boolean): Shard[] {
  const R = lite ? 14 : 22
  const K = lite ? 4 : 6
  const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y)) * 1.08
  const step = (Math.PI * 2) / R
  const angles = Array.from({ length: R }, (_, i) => i * step + (Math.random() - 0.5) * step * 0.55)
  const radii = Array.from({ length: K + 1 }, (_, j) => (j === 0 ? 0 : far * Math.pow(j / K, 1.55)))
  const P: Pt[][] = angles.map((a) =>
    radii.map((r, j) => {
      const jr = j === 0 || j === K ? r : r * (1 + (Math.random() - 0.5) * 0.24)
      const ja = a + (j === 0 ? 0 : (Math.random() - 0.5) * step * 0.18)
      return [x + Math.cos(ja) * jr, y + Math.sin(ja) * jr] as Pt
    }),
  )
  const shards: Shard[] = []
  for (let i = 0; i < R; i++) {
    const n = (i + 1) % R
    for (let j = 0; j < K; j++) {
      const poly: Pt[] = j === 0 ? [[x, y], P[i][1], P[n][1]] : [P[i][j], P[i][j + 1], P[n][j + 1], P[n][j]]
      const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length
      const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length
      const xs = poly.map((p) => p[0])
      const ys = poly.map((p) => p[1])
      const onScreen = Math.max(...xs) > 0 && Math.min(...xs) < W && Math.max(...ys) > 0 && Math.min(...ys) < H
      shards.push({ poly, ring: j, cx, cy, onScreen })
    }
  }
  return shards
}

const CRACK_MS = 190 // the cracks show on the old page before anything falls
const RING_GAP_MS = 60

function ringDelay(ring: number) {
  return CRACK_MS + ring * RING_GAP_MS + Math.random() * 40
}

/** Shards in the old background colour, falling under gravity. Live in the new page. */
function dropShards(shards: Shard[], from: [number, number, number], W: number, H: number) {
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = `position:fixed;inset:0;z-index:${TOP};pointer-events:none;overflow:hidden`
  const edge = isLightRgb(from) ? 'rgb(0 0 0 / 0.28)' : 'rgb(255 255 255 / 0.42)'
  const ns = 'http://www.w3.org/2000/svg'
  const done: Promise<unknown>[] = []
  for (const s of shards) {
    if (!s.onScreen) continue
    const xs = s.poly.map((p) => p[0])
    const ys = s.poly.map((p) => p[1])
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    const w = Math.max(...xs) - minX
    const h = Math.max(...ys) - minY
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('width', String(w + 2))
    svg.setAttribute('height', String(h + 2))
    svg.setAttribute('viewBox', `-1 -1 ${w + 2} ${h + 2}`)
    svg.style.cssText = `position:absolute;left:${minX - 1}px;top:${minY - 1}px;overflow:visible;transform-origin:${s.cx - minX + 1}px ${s.cy - minY + 1}px;will-change:transform,opacity`
    const pts = s.poly.map((p) => `${f2(p[0] - minX)},${f2(p[1] - minY)}`).join(' ')
    const body = document.createElementNS(ns, 'polygon')
    body.setAttribute('points', pts)
    body.setAttribute('fill', rgb(from))
    body.setAttribute('stroke', edge)
    body.setAttribute('stroke-width', '1.2')
    body.setAttribute('stroke-linejoin', 'round')
    const sheen = document.createElementNS(ns, 'polygon')
    sheen.setAttribute('points', pts)
    sheen.setAttribute('fill', 'url(#themefx-sheen)')
    svg.append(body, sheen)
    layer.appendChild(svg)

    // Fly away from the impact, then gravity takes over.
    const dx = s.cx - shards[0].poly[0][0]
    const dy = s.cy - shards[0].poly[0][1]
    const len = Math.hypot(dx, dy) || 1
    const push = 90 + Math.random() * 200
    const vx = (dx / len) * push
    const vy = (dy / len) * push * 0.5 - (60 + Math.random() * 90)
    const g = 2400 + Math.random() * 700
    const spin = (Math.random() - 0.5) * 540
    const T = 1.05 + Math.random() * 0.35
    const frames: Keyframe[] = []
    for (let k = 0; k <= 8; k++) {
      const t = (k / 8) * T
      frames.push({
        transform: `translate(${f2(vx * t)}px, ${f2(vy * t + 0.5 * g * t * t)}px) rotate(${f2(spin * t)}deg) scale(${f2(1 - 0.12 * (k / 8))})`,
        opacity: k < 6 ? 1 : 1 - (k - 5) / 3,
      })
    }
    done.push(
      svg.animate(frames, { duration: T * 1000, delay: ringDelay(s.ring), easing: 'linear', fill: 'both' }).finished,
    )
  }
  // A single gradient every shard shares: a cold highlight across the glass.
  const defs = document.createElementNS(ns, 'svg')
  defs.setAttribute('width', '0')
  defs.setAttribute('height', '0')
  defs.style.position = 'absolute'
  defs.innerHTML =
    '<defs><linearGradient id="themefx-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.32"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.04"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'
  layer.prepend(defs)
  document.body.appendChild(layer)
  Promise.allSettled(done).then(() => layer.remove())
  // Safety net if the animations never settle (tab hidden mid-flight).
  setTimeout(() => layer.remove(), 4000)
  void W
  void H
}

/**
 * Cut the old page's photograph: first just the cracks, then ring by ring the
 * shards (the falling copies underneath take over). Returns a cleanup.
 */
function runShatter(shards: Shard[], W: number, H: number, from: [number, number, number]): () => void {
  void from
  const style = document.createElement('style')
  document.head.appendChild(style)
  const delays = shards.map((s) => ringDelay(s.ring))
  const maskFor = (gone: (i: number) => boolean) => {
    let fill = ''
    let crack = ''
    shards.forEach((s, i) => {
      if (gone(i) || !s.onScreen) return
      const d = s.poly.map((p, k) => `${k ? 'L' : 'M'}${f2(p[0])} ${f2(p[1])}`).join('') + 'Z'
      fill += d
      crack += d
    })
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}' preserveAspectRatio='none'>` +
      `<defs><mask id='m' maskUnits='userSpaceOnUse' x='0' y='0' width='${W}' height='${H}'>` +
      `<rect width='${W}' height='${H}' fill='black'/><path d='${fill}' fill='white'/>` +
      `<path d='${crack}' fill='none' stroke='black' stroke-width='2.2' stroke-linejoin='round'/></mask></defs>` +
      `<rect width='${W}' height='${H}' fill='white' mask='url(#m)'/></svg>`
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
    return `html.themefx-shatter::view-transition-old(root){-webkit-mask-image:${url};mask-image:${url};}`
  }

  const timers: number[] = []
  style.textContent = maskFor(() => false) // cracks only
  const steps = Array.from(new Set(delays.map((d) => Math.round(d / 30) * 30))).sort((a, b) => a - b)
  for (const at of steps) {
    timers.push(window.setTimeout(() => (style.textContent = maskFor((i) => delays[i] <= at + 15)), at))
  }
  const end = Math.max(...delays) + 80
  // Something must run on the old photograph or the transition ends at once.
  document.documentElement.animate(
    { opacity: [1, 1, 0] },
    { duration: end, easing: 'linear', fill: 'forwards', pseudoElement: '::view-transition-old(root)' },
  )
  return () => {
    timers.forEach(clearTimeout)
    style.remove()
  }
}

/* ───────────────────────── flashlight ───────────────────────── */

const FLASH_EVENT = 'themefx:flashlight'
let torch: HTMLDivElement | null = null
let torchOff: (() => void) | null = null

export const flashlightOn = () => !!torch

export function onFlashlight(cb: (on: boolean) => void) {
  const h = (e: Event) => cb((e as CustomEvent<boolean>).detail)
  window.addEventListener(FLASH_EVENT, h)
  return () => window.removeEventListener(FLASH_EVENT, h)
}

/** Lights out, torch on: a beam follows the pointer. `start` is where it first shines. */
export function setFlashlight(on: boolean, start?: { x: number; y: number }) {
  if (on === !!torch) return
  if (!on) {
    torchOff?.()
    return
  }
  const S = Math.max(window.innerWidth, window.innerHeight) * 3.2
  const r = Math.min(190, Math.max(120, Math.min(window.innerWidth, window.innerHeight) * 0.24))
  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  el.className = 'themefx-torch'
  el.style.cssText =
    `position:fixed;left:0;top:0;width:${S}px;height:${S}px;z-index:${TOP - 1};pointer-events:none;will-change:transform;` +
    `background:radial-gradient(circle at 50% 50%, rgb(255 240 200 / 0.07) 0, rgb(255 240 200 / 0.03) ${r * 0.55}px, rgb(3 4 6 / 0.55) ${r}px, rgb(3 4 6 / 0.93) ${r * 1.7}px, rgb(3 4 6 / 0.95) 100%)`
  document.body.appendChild(el)
  torch = el

  let x = start?.x ?? window.innerWidth / 2
  let y = start?.y ?? window.innerHeight / 2
  let tx = x
  let ty = y
  let raf = 0
  const place = () => {
    x += (tx - x) * 0.22
    y += (ty - y) * 0.22
    el.style.transform = `translate3d(${f2(x - S / 2)}px, ${f2(y - S / 2)}px, 0)`
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(place) : 0
  }
  const move = (e: PointerEvent) => {
    tx = e.clientX
    ty = e.clientY
    if (!raf) raf = requestAnimationFrame(place)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setFlashlight(false)
  }
  place()
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerdown', move, { passive: true })
  window.addEventListener('keydown', key)
  if (!reducedMotion()) {
    el.animate({ opacity: [0, 0.85, 0.25, 1, 0.7, 1] }, { duration: 650, easing: 'linear' })
  }
  torchOff = () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerdown', move)
    window.removeEventListener('keydown', key)
    torch = null
    torchOff = null
    window.dispatchEvent(new CustomEvent(FLASH_EVENT, { detail: false }))
    if (reducedMotion()) el.remove()
    else el.animate({ opacity: [1, 0] }, { duration: 380, easing: 'ease-out' }).finished.finally(() => el.remove())
  }
  window.dispatchEvent(new CustomEvent(FLASH_EVENT, { detail: true }))
}
