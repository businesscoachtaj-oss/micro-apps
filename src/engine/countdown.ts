// A countdown that keeps the right time even if the phone is slow to redraw.
import { useEffect, useRef, useState } from 'react'
import { beep, setAwake } from './beep'

export function useCountdown(onDone?: () => void) {
  const [end, setEnd] = useState<number | null>(null)
  const [held, setHeld] = useState<number | null>(null) // ms left while paused
  const [total, setTotal] = useState(0)
  const [now, setNow] = useState(Date.now())
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (end == null || held != null) return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [end, held])
  useEffect(() => {
    if (end != null && held == null && now >= end) { setEnd(null); setAwake(false); beep(); done.current?.() }
  }, [now, end, held])
  const msLeft = held ?? (end != null ? Math.max(0, end - now) : 0)
  return {
    left: Math.ceil(msLeft / 1000),
    total,
    running: end != null && held == null,
    paused: held != null,
    active: end != null,
    start(sec: number) { setTotal(sec); setHeld(null); setNow(Date.now()); setEnd(Date.now() + sec * 1000); setAwake(true) },
    add(sec: number) { if (held != null) setHeld((h) => Math.max(0, (h ?? 0) + sec * 1000)); else if (end != null) setEnd((e) => Math.max(Date.now(), (e ?? 0) + sec * 1000)); setTotal((t) => Math.max(1, t + sec)) },
    pause() { if (end != null && held == null) setHeld(Math.max(0, end - Date.now())) },
    resume() { if (held != null) { setEnd(Date.now() + held); setHeld(null) } },
    stop() { setEnd(null); setHeld(null); setAwake(false) },
  }
}

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
