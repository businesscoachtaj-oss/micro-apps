// src/spots.tsx: named spots on a screen that the first-open tour (src/tour.tsx) can point at.
// ADDED (12 Dec 2026). Kept apart from the tour so src/kit.tsx can mark spots without a circular import.
import React, { useEffect, useRef } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'

export type Rect = { x: number; y: number; width: number; height: number }
const spots = new Map<string, React.RefObject<any>>()

/** Marks a spot the tour can point at. */
export function Spot({ name, children, style }: { name: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<any>(null)
  useEffect(() => {
    spots.set(name, ref)
    return () => { if (spots.get(name) === ref) spots.delete(name) }
  }, [name])
  return <View ref={ref} style={style} collapsable={false}>{children}</View>
}

export function measureSpot(name: string): Promise<Rect | null> {
  const view = spots.get(name)?.current
  if (!view) return Promise.resolve(null)
  return new Promise((resolve) => {
    try { view.measureInWindow((x: number, y: number, width: number, height: number) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null)) } catch { resolve(null) }
  })
}

/** Whether a spot is on a mounted screen right now. */
export const hasSpot = (name: string) => !!spots.get(name)?.current
