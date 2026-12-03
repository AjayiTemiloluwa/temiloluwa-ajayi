'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const SHARD_COUNT = 12

const SUN = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <circle cx={12} cy={12} r={5} />
    <path d="M12 1v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
  </svg>
)

const MOON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
  </svg>
)

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark')
  const [pulling, setPulling] = useState<boolean>(false)
  const [shattering, setShattering] = useState<boolean>(false)
  const [reduced, setReduced] = useState<boolean>(false)
  const yankRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shardRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isDark = () => document.documentElement.dataset.theme === 'dark'

  useEffect(() => {
    setTheme(isDark() ? 'dark' : 'light')
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const applyTheme = useCallback((next: 'light' | 'dark') => {
    setTheme(next)
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('theme', next) } catch { /* ignore */ }
  }, [])

  const pull = useCallback(() => {
    const next: 'light' | 'dark' = isDark() ? 'light' : 'dark'
    setTheme(next)
    if (reduced) { applyTheme(next); return }
    setShattering(true)
    setPulling(true)
    shardRef.current = setTimeout(() => { applyTheme(next); setShattering(false) }, 300)
    yankRef.current = setTimeout(() => { setPulling(false); yankRef.current = null }, 150)
  }, [applyTheme, reduced])

  useEffect(() => {
    return () => { if (yankRef.current) clearTimeout(yankRef.current); if (shardRef.current) clearTimeout(shardRef.current) }
  }, [])

  const on = theme === 'light'
  const dur = reduced ? '0ms' : pulling ? '120ms' : '400ms'
  const ease = reduced ? 'linear' : pulling ? 'cubic-bezier(0.34, 1.56, 0.64, 1)' : 'cubic-bezier(0.4, 0, 0.2, 1)'

  useEffect(() => {
    if (on || reduced) return
    const onMove = (e: MouseEvent) => {
      document.documentElement.style.setProperty('--fx', `${(e.clientX / window.innerWidth) * 100}%`)
      document.documentElement.style.setProperty('--fy', `${(e.clientY / window.innerHeight) * 100}%`)
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [on, reduced])

  return (
    <button
      type="button"
      onClick={pull}
      role="switch"
      aria-checked={on}
      aria-label={on ? 'Switch to dark theme' : 'Switch to light theme'}
      data-cursor={on ? 'Pull to dim' : 'Pull to brighten'}
      className="relative inline-flex h-11 w-22 items-center justify-between gap-3 rounded-full border border-fg/20 bg-paper px-3 py-1.5 text-fg transition-colors hover:border-fg/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 active:scale-95 overflow-hidden"
    >
      {!on && <div className="flashlight-beam" />}

      {on ? SUN : MOON}

      {shattering && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          {Array.from({ length: SHARD_COUNT }, (_, i) => {
            const angle = (i / SHARD_COUNT) * Math.PI * 2
            const dist = 40 + i * 14
            const dx = Math.round(Math.cos(angle) * dist)
            const dy = Math.round(Math.sin(angle) * dist)
            const rot = Math.round((Math.random() - 0.5) * 180)
            return (
              <div
                key={i}
                className="glass-shard"
                style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--rot': `${rot}deg` } as React.CSSProperties}
              />
            )
          })}
        </div>
      )}

      <div className="relative flex h-6 w-11 items-center shrink-0">
        <div className="absolute -top-1 left-[46%] w-3 h-1 rounded-full bg-fg/20" />
        <div
          className="absolute top-2 left-1/2 -translate-x-1/2 w-[1px] bg-fg/40"
          style={{ height: pulling ? 19 : 10, transition: `height ${dur} ${ease}` }}
        />
        <div
          className="absolute left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-fg/50 bg-paper shadow-sm"
          style={{ top: pulling ? 17 : 9, transition: `top ${dur} ${ease}` }}
        />
        <div
          className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-8 h-3 rounded-full border border-fg/40 bg-fg/10 flex items-center ${on ? 'justify-start pl-1' : 'justify-end pr-1'} transition-all duration-300 ease-out ${reduced ? 'duration-0' : ''}`}
        >
          <div className="w-2 h-2 rounded-full bg-fg shadow-sm" />
        </div>
      </div>
    </button>
  )
}