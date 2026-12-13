// 時刻は「0時からの分」、日付は "YYYY-MM-DD" 文字列で扱う
export const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}
export const fmt = (min: number): string => {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
export const fmtShort = (min: number): string => {
  const h = Math.floor(min / 60)
  const m = min % 60
  return m === 0 ? `${h}時` : `${h}時${m}分`
}
const WD = ['日', '月', '火', '水', '木', '金', '土']
const parse = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}
const iso = (dt: Date) => dt.toISOString().slice(0, 10)
export const addDays = (d: string, n: number): string => {
  const dt = parse(d)
  dt.setUTCDate(dt.getUTCDate() + n)
  return iso(dt)
}
export const weekdayIdx = (d: string): number => parse(d).getUTCDay() // 0=日
export const wd = (d: string): string => WD[weekdayIdx(d)]
export const md = (d: string): string => {
  const [, m, day] = d.split('-').map(Number)
  return `${m}/${day}`
}
export const mdw = (d: string): string => `${md(d)}(${wd(d)})`
export const dayNum = (d: string): number => Number(d.slice(8, 10))
export const compact = (d: string): string => d.replace(/-/g, '')
export const fromCompact = (s: string): string | null =>
  /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : null
/** 月曜始まりの週の初日 */
export const weekStart = (d: string): string => {
  const w = weekdayIdx(d)
  return addDays(d, w === 0 ? -6 : 1 - w)
}
export const overlaps = (a1: number, a2: number, b1: number, b2: number) => a1 < b2 && b1 < a2
