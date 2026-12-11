'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FLIP_LABEL,
  flashlightOn,
  flipTheme,
  onFlashlight,
  reducedMotion,
  setFlashlight,
  takeFlipStyle,
} from '@/lib/themeFx'

/**
 * PullCord — the theme switch is a light-bulb with a pull cord hanging from it.
 *
 *   drag the bead down and let go   → click! the theme flips (glass shatter, silk pull,
 *                                      pond ripple or pour — a different one each pull)
 *   tap / Enter / Space              → the cord pulls itself
 *   hold the bead (~0.6 s) or press F → flashlight mode; pull again or Esc to end it
 *
 * The cord is a spring: it stretches as you drag, snaps back with a bounce, and
 * swings a little when the page scrolls. Frames are written straight to the
 * DOM (no React render per frame). Shared by Inchstone and the portfolio; each
 * app passes how to read and set its own theme.
 */
interface Props {
  isDark: () => boolean
  /** Set the theme synchronously (class/attribute, storage, meta colour…). */
  apply: (dark: boolean) => void
  /** CSS variable with the page background as "r g b" — the colour of the glass. */
  bgVar: string
  /** Attribute(s) on <html> that change with the theme, to stay in sync. */
  watch: string[]
  className?: string
}

const BULB = 22 // bulb height; the cord hangs from its base
const REST = 40 // cord length at rest
const ARM = 34 // stretch past this and the switch clicks
const MAX = 120 // the cord will not stretch further than this
const HOLD_MS = 600

export function PullCord({ isDark, apply, bgVar, watch, className = '' }: Props) {
  const [on, setOn] = useState(false) // light theme = the bulb is on
  const [flash, setFlash] = useState(false)
  const [label, setLabel] = useState('')
  const rootRef = useRef<HTMLSpanElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const beadRef = useRef<HTMLButtonElement>(null)

  // spring state: offset of the bead from its resting spot, and velocity
  const s = useRef({ x: 0, y: 0, vx: 0, vy: 0, drag: false, raf: 0, last: 0 })
  const g = useRef({ sx: 0, sy: 0, moved: false, armed: false, held: false, timer: 0 })

  const draw = useCallback(() => {
    const { x, y } = s.current
    const endY = REST + y
    // the middle of the cord lags behind the bead, so it bows as it swings
    pathRef.current?.setAttribute('d', `M60 0 Q${(60 + x * 0.35).toFixed(1)} ${(endY * 0.55).toFixed(1)} ${(60 + x).toFixed(1)} ${endY.toFixed(1)}`)
    pathRef.current?.setAttribute('stroke-width', (1.6 - Math.min(0.6, Math.max(0, y) / 160)).toFixed(2))
    if (beadRef.current) beadRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${(BULB + endY - 7).toFixed(1)}px, 0) rotate(${(-x * 0.5).toFixed(1)}deg)`
  }, [])

  const tick = useCallback(
    (now: number) => {
      const st = s.current
      const dt = Math.min(1 / 30, st.last ? (now - st.last) / 1000 : 1 / 60)
      st.last = now
      if (!st.drag) {
        st.vx += (-90 * st.x - 3.2 * st.vx) * dt // long, lazy swing
        st.vy += (-420 * st.y - 15 * st.vy) * dt // quick snap with a bounce
        st.x += st.vx * dt
        st.y += st.vy * dt
      }
      draw()
      const still = Math.abs(st.x) + Math.abs(st.y) < 0.15 && Math.abs(st.vx) + Math.abs(st.vy) < 0.5
      if (st.drag || !still) st.raf = requestAnimationFrame(tick)
      else {
        st.x = st.y = st.vx = st.vy = 0
        st.raf = 0
        st.last = 0
        draw()
      }
    },
    [draw],
  )

  const wake = useCallback(() => {
    if (reducedMotion()) {
      const st = s.current
      if (!st.drag) st.x = st.y = st.vx = st.vy = 0
      draw()
      return
    }
    if (!s.current.raf) s.current.raf = requestAnimationFrame(tick)
  }, [draw, tick])

  // stay in sync with the theme, wherever it is changed from
  useEffect(() => {
    setOn(!isDark())
    setFlash(flashlightOn())
    draw()
    const mo = new MutationObserver(() => setOn(!isDark()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: watch })
    const off = onFlashlight(setFlash)
    return () => {
      mo.disconnect()
      off()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // the cord swings a little when the page scrolls under it
  useEffect(() => {
    const seen = new WeakMap<EventTarget, number>()
    const onScroll = (e: Event) => {
      const t = e.target
      const el = t === document ? document.scrollingElement : (t as HTMLElement)
      if (!el || !('scrollTop' in el)) return
      const top = (el as HTMLElement).scrollTop
      const prev = seen.get(el) ?? top
      seen.set(el, top)
      const d = top - prev
      if (!d || s.current.drag) return
      const st = s.current
      st.vx = Math.max(-220, Math.min(220, st.vx + Math.max(-90, Math.min(90, d * 1.4))))
      wake()
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', onScroll, { capture: true })
  }, [wake])

  useEffect(() => () => {
    cancelAnimationFrame(s.current.raf)
    clearTimeout(g.current.timer)
  }, [])

  const showLabel = (text: string) => {
    setLabel(text)
    window.setTimeout(() => setLabel((l) => (l === text ? '' : l)), 1500)
  }

  const beadCentre = () => {
    const r = beadRef.current?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth - 40, y: 80 }
  }

  /** The switch clicks: end the flashlight, or flip the theme. */
  const fire = () => {
    navigator.vibrate?.(8)
    if (flashlightOn()) {
      setFlashlight(false)
      showLabel('Lights on')
      return
    }
    const style = takeFlipStyle()
    const { x, y } = beadCentre()
    const next = !isDark()
    if (!reducedMotion()) showLabel(FLIP_LABEL[style])
    void flipTheme(() => apply(next), { style, x, y, bgVar })
  }

  const toggleTorch = () => {
    navigator.vibrate?.([10, 40, 10])
    const on = !flashlightOn()
    setFlashlight(on, beadCentre())
    showLabel(on ? 'Flashlight' : 'Lights on')
  }

  /** Tap or keyboard: the cord pulls itself, clicks at the bottom, springs back. */
  const autoPull = () => {
    const st = s.current
    if (reducedMotion()) {
      fire()
      return
    }
    st.drag = true
    const t0 = performance.now()
    const from = st.y
    const to = ARM + 14
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 140)
      st.y = from + (to - from) * (1 - Math.pow(1 - k, 3))
      draw()
      if (k < 1) requestAnimationFrame(step)
      else {
        st.drag = false
        st.vy = 0
        fire()
        wake()
      }
    }
    requestAnimationFrame(step)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const st = s.current
    st.drag = true
    st.vx = st.vy = 0
    g.current = { sx: e.clientX - st.x, sy: e.clientY - st.y, moved: false, armed: false, held: false, timer: 0 }
    g.current.timer = window.setTimeout(() => {
      if (!g.current.moved && s.current.drag) {
        g.current.held = true
        toggleTorch()
      }
    }, HOLD_MS)
    rootRef.current?.setAttribute('data-grab', '')
    wake()
  }

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = s.current
    if (!st.drag || g.current.held) return
    const dx = e.clientX - g.current.sx
    const dy = e.clientY - g.current.sy
    if (!g.current.moved && Math.hypot(dx, dy) > 6) {
      g.current.moved = true
      clearTimeout(g.current.timer)
    }
    // elastic: easy at first, stiffer the further it goes
    st.y = dy > 0 ? MAX * (1 - Math.exp(-dy / MAX)) : dy * 0.25
    st.x = 56 * Math.tanh(dx / 90)
    const armed = st.y >= ARM
    if (armed !== g.current.armed) {
      g.current.armed = armed
      if (armed) navigator.vibrate?.(5)
      rootRef.current?.toggleAttribute('data-armed', armed)
    }
  }

  const onPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = s.current
    if (!st.drag) return
    clearTimeout(g.current.timer)
    st.drag = false
    rootRef.current?.removeAttribute('data-grab')
    rootRef.current?.removeAttribute('data-armed')
    const { held, moved, armed } = g.current
    if (e.type === 'pointercancel' || held) return wake()
    if (!moved) return autoPull()
    if (armed) fire()
    wake()
  }

  const onClick = (e: React.MouseEvent) => {
    if (e.detail === 0) autoPull() // keyboard (pointer taps are handled above)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault()
      toggleTorch()
    }
  }

  const nudge = () => {
    if (s.current.drag) return
    s.current.vx += 50
    wake()
  }

  return (
    <span ref={rootRef} className={`pullcord ${className}`} data-on={on ? '' : undefined} data-flash={flash ? '' : undefined}>
      <svg className="pullcord-bulb" width="18" height={BULB} viewBox="0 0 18 22" aria-hidden="true">
        <path className="pullcord-glass" d="M9 1.2a6.6 6.6 0 0 0-3.9 11.9c.8.6 1.3 1.5 1.3 2.5v.6h5.2v-.6c0-1 .5-1.9 1.3-2.5A6.6 6.6 0 0 0 9 1.2Z" />
        <path className="pullcord-filament" d="M7.2 16v-3.4L9 10.4l1.8 2.2V16" />
        <path className="pullcord-cap" d="M6.4 17.6h5.2M6.9 19.6h4.2" />
      </svg>
      <svg className="pullcord-cord" width="120" height="240" viewBox="0 0 120 240" aria-hidden="true">
        <path ref={pathRef} d={`M60 0 Q60 ${REST * 0.55} 60 ${REST}`} />
      </svg>
      <button
        ref={beadRef}
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={on ? 'Pull the cord for the dark theme' : 'Pull the cord for the light theme'}
        aria-keyshortcuts="F"
        title={flash ? 'Pull to turn the lights back on' : 'Pull for light / dark · hold (or press F) for a flashlight'}
        data-cursor={flash ? 'LIGHTS ON' : 'PULL'}
        className="pullcord-bead"
        style={{ transform: `translate3d(0px, ${BULB + REST - 7}px, 0)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerEnter={(e) => e.pointerType === 'mouse' && nudge()}
        onClick={onClick}
        onKeyDown={onKeyDown}
      >
        <span className="pullcord-knob" />
      </button>
      <span className="pullcord-label" aria-live="polite">
        {label}
      </span>
    </span>
  )
}
