'use client'

import { useEffect, useState } from 'react'
import { PullCord } from '@/components/ui/PullCord'

/**
 * ThemeToggle — the portfolio's light / dark switch (same as the BGFH site).
 *
 *   md and up  a pull cord: drag the bead down and let go (PullCord, lib/themeFx)
 *   phones     a round sun/moon button; the new theme wipes in as a circle
 *              from the button (View Transitions, where the browser has them)
 *
 * The cord hangs below the bar, which on a phone would cover the page's first
 * lines, so phones get the button instead. The theme lives on
 * <html data-theme>; a tiny script in the layout sets it before first paint.
 */
const isDark = () => document.documentElement.dataset.theme === 'dark'

function apply(dark: boolean) {
  const next = dark ? 'dark' : 'light'
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem('theme', next)
  } catch {
    // storage blocked — the choice still applies for this visit
  }
}

type Doc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }

const SUN = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
    <circle cx={12} cy={12} r={5} />
    <path d="M12 1v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
  </svg>
)

const MOON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
  </svg>
)

function ThemeButton() {
  const [dark, setDark] = useState(true)

  useEffect(() => {
    setDark(isDark())
    const mo = new MutationObserver(() => setDark(isDark()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => mo.disconnect()
  }, [])

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = !isDark()
    const doc = document as Doc
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!doc.startViewTransition || reduced) return apply(next)
    const r = e.currentTarget.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    // html.themefx turns off the browser's default cross-fade (globals.css)
    const html = document.documentElement
    html.classList.add('themefx')
    doc.startViewTransition(() => apply(next)).ready.then(() => {
      html
        .animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 650, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
        )
        .finished.finally(() => html.classList.remove('themefx'))
    })
  }

  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} className="icon-btn md:hidden">
      {dark ? SUN : MOON}
    </button>
  )
}

export function ThemeToggle() {
  return (
    <>
      <span className="hidden md:contents">
        <PullCord isDark={isDark} apply={apply} bgVar="--bg-rgb" watch={['data-theme']} />
      </span>
      <ThemeButton />
    </>
  )
}
