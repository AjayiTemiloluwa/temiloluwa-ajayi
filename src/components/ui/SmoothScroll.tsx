'use client'

import { useEffect } from 'react'
import type Lenis from 'lenis'
import { gsap, ScrollTrigger, hasFinePointer, prefersReducedMotion } from '@/lib/gsap'

/**
 * A trackpad, not a notched mouse wheel? Mouse notches report wheelDelta in
 * steps of 120 (Chrome, Edge, Safari) or scroll by lines (Firefox); trackpads
 * send small, uneven pixel deltas and often a sideways component. A wrong guess
 * is harmless: it only means native scrolling.
 */
export function looksLikeTrackpad(e: WheelEvent): boolean {
  if (e.deltaMode !== 0) return false
  if (e.deltaX !== 0) return true
  const wd = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY
  if (typeof wd === 'number' && wd !== 0) return wd % 120 !== 0
  return !Number.isInteger(e.deltaY) || Math.abs(e.deltaY) < 4
}

/**
 * SmoothScroll — Lenis smooth scrolling for mouse wheels (trackpads scroll natively),
 * driven by GSAP's ticker so smooth scroll and every ScrollTrigger
 * (pins, scrubs, snaps) read the same scroll position on the same
 * frame. Touch devices keep native scrolling.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion() || !hasFinePointer()) return

    let cancelled = false
    let lenis: Lenis | null = null
    let trackpad = false
    const tick = (time: number) => lenis?.raf(time * 1000)

    import('lenis')
      .then(({ default: LenisCtor }) => {
        if (cancelled) return
        lenis = new LenisCtor({
          lerp: 0.09,
          wheelMultiplier: 1,
          syncTouch: false,
          // a pinned section (the gallery) can hold the page: wheel input is
          // then ignored here and that section steps through its own story.
          // (Not lenis.stop(): that sets overflow:clip, which blocks scripted
          // glides too and hides the scrollbar, shifting the whole layout.)
          virtualScroll: ({ event }) => {
            if (document.documentElement.hasAttribute('data-scroll-hold')) return false
            // Trackpads already glide (the OS adds momentum). Smoothing them again in
            // JavaScript made two-finger scrolling feel heavy or stuck whenever the
            // page was busy (3D portrait, paint). Once a trackpad is seen, its wheel
            // events scroll natively; a notched mouse wheel keeps the smooth glide.
            if (!trackpad && event.type === 'wheel' && looksLikeTrackpad(event as WheelEvent)) trackpad = true
            if (lenis) lenis.options.smoothWheel = !trackpad
            return true
          },
        })
        lenis.on('scroll', ScrollTrigger.update)
        gsap.ticker.add(tick)
        gsap.ticker.lagSmoothing(0)
        document.documentElement.classList.add('lenis', 'lenis-smooth')
        ;(window as unknown as { __lenis?: Lenis }).__lenis = lenis
      })
      .catch(() => {})

    return () => {
      cancelled = true
      gsap.ticker.remove(tick)
      lenis?.destroy()
      delete (window as unknown as { __lenis?: Lenis }).__lenis
      document.documentElement.classList.remove('lenis', 'lenis-smooth')
    }
  }, [])

  return null
}
