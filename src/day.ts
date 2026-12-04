// Dates as local YYYY-MM-DD, the same way the main apps store logged_date.
export function dayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}
export function lastDays(n: number, end = dayKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - n + 1))
}
export function niceDay(key: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-AU', opts)
}
export const weekdayLetter = (key: string) => niceDay(key, { weekday: 'narrow' })
export function timeNow(): string {
  return new Date().toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
}
export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}
