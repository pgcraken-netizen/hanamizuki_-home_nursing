// デモ用の架空データ。実在の人物・利用者とは関係ありません。
import type { Client, ShiftCode, Staff, Visit, VisitKind } from './types'
import { addDays, fmt, toMin, weekdayIdx } from './time'

export const DEMO_TODAY = '2026-12-16'
export const WEEK_START = '2026-12-14'
export const WEEK_END = '2026-12-20'
export const MONTH_DAYS: string[] = Array.from({ length: 31 }, (_, i) => addDays('2026-12-01', i))
export const WEEK_DAYS: string[] = Array.from({ length: 7 }, (_, i) => addDays(WEEK_START, i))

export const STAFF: Staff[] = [
  { id: 's1', name: '職員A', role: '看護師', employment: '常勤' },
  { id: 's2', name: '職員B', role: '看護師', employment: '常勤' },
  { id: 's3', name: '職員C', role: '看護師', employment: '常勤' },
  { id: 's4', name: '職員D', role: '看護師', employment: '常勤' },
  { id: 's5', name: '職員E', role: '看護師', employment: '非常勤' },
  { id: 's6', name: '職員F', role: '看護師', employment: '非常勤' },
  { id: 's7', name: '職員G', role: '理学療法士', employment: '常勤' },
]

const LETTERS = 'ABCDEFGHIJKLMNOPQRST'.split('')
const LOW = new Set(['F', 'K', 'N', 'P', 'Q', 'T']) // 状態が安定（振替しやすい）
const HIGH = new Set(['A', 'D', 'O', 'S'])
export const CLIENTS: Client[] = LETTERS.map((l, i) => ({
  id: `c${i + 1}`,
  name: `${l}様`,
  priority: HIGH.has(l) ? 'high' : LOW.has(l) ? 'low' : 'normal',
}))
const C = (letter: string) => `c${LETTERS.indexOf(letter) + 1}`

export const DEFAULT_CODES: ShiftCode[] = [
  { key: 'day', label: '日勤', symbols: ['日', '日勤'], start: toMin('09:00'), end: toMin('17:30'), work: true },
  { key: 'early', label: '早番', symbols: ['早', '早番'], start: toMin('08:00'), end: toMin('16:30'), work: true },
  { key: 'late', label: '遅番', symbols: ['遅', '遅番'], start: toMin('10:30'), end: toMin('19:00'), work: true },
  { key: 'half', label: '半日', symbols: ['半', '半日', 'AM'], start: toMin('09:00'), end: toMin('13:00'), work: true },
  { key: 'off', label: '休', symbols: ['休', '公', '／', '/'], start: null, end: null, work: false },
  { key: 'paid', label: '有休', symbols: ['有', '有休', '年休'], start: null, end: null, work: false },
]

// ---- 勤務表（2026年12月）----
// 曜日ごとの基本パターン（月〜日）。週によって土日の当番を入れ替える。
const T: Record<string, string[]> = {
  s1: ['day', 'day', 'day', 'day', 'day', 'off', 'off'],
  s2: ['early', 'day', 'day', 'off', 'day', 'half', 'off'],
  s3: ['day', 'off', 'day', 'day', 'late', 'off', 'off'],
  s4: ['day', 'day', 'day', 'day', 'off', 'day', 'off'],
  s5: ['early', 'off', 'early', 'early', 'early', 'off', 'off'],
  s6: ['late', 'late', 'late', 'off', 'late', 'off', 'day'],
  s7: ['day', 'day', 'day', 'day', 'day', 'off', 'off'],
}
const PAID: Record<string, string[]> = {
  s1: ['2026-12-24'],
  s3: ['2026-12-25'],
  s7: ['2026-12-28'],
  s5: ['2026-12-09'],
}

export function buildDefaultRoster(): Record<string, Record<string, string>> {
  const roster: Record<string, Record<string, string>> = {}
  for (const s of STAFF) {
    roster[s.id] = {}
    MONTH_DAYS.forEach((d) => {
      const w = (weekdayIdx(d) + 6) % 7 // 0=月
      const weekNo = Math.floor((Number(d.slice(8)) + 1) / 7) // ざっくり週番号
      let code = T[s.id][w]
      if (weekNo % 2 === 1) {
        // 隔週で土日当番を入れ替え
        if (w === 5) code = s.id === 's1' ? 'half' : s.id === 's3' ? 'day' : s.id === 's2' || s.id === 's4' ? 'off' : code
        if (w === 6) code = s.id === 's5' ? 'day' : s.id === 's6' ? 'off' : code
      }
      if (PAID[s.id]?.includes(d)) code = 'paid'
      roster[s.id][d] = code
    })
  }
  // デモの中心日（12/16 水）は全員出勤
  roster.s1[DEMO_TODAY] = 'day'
  roster.s2[DEMO_TODAY] = 'day'
  roster.s3[DEMO_TODAY] = 'day'
  roster.s4[DEMO_TODAY] = 'day'
  roster.s5[DEMO_TODAY] = 'early'
  roster.s6[DEMO_TODAY] = 'late'
  roster.s7[DEMO_TODAY] = 'day'
  return roster
}

// ---- 訪問予定（対象週 12/14〜12/20）----
type Row = [string, string, string, number, VisitKind?]
// 12/16 は外乱サンプルに合わせて手で組んだ予定
const TODAY_ROWS: Row[] = [
  ['s1', 'A', '09:00', 60], ['s1', 'K', '10:30', 60], ['s1', 'F', '13:20', 50], ['s1', 'H', '16:00', 60],
  ['s2', 'D', '09:00', 60], ['s2', 'B', '10:30', 60], ['s2', 'C', '13:00', 40], ['s2', 'G', '14:30', 60], ['s2', 'J', '16:00', 60],
  ['s3', 'E', '09:00', 60], ['s3', 'L', '10:30', 60], ['s3', 'M', '13:00', 60], ['s3', 'N', '14:30', 60],
  ['s4', 'O', '09:00', 60], ['s4', 'P', '10:30', 60], ['s4', 'Q', '13:00', 60], ['s4', 'I', '14:30', 60], ['s4', 'R', '16:00', 50],
  ['s5', 'S', '08:00', 40], ['s5', 'T', '10:30', 60], ['s5', 'A', '14:00', 40], ['s5', 'D', '15:00', 40],
  ['s6', 'O', '13:00', 40], ['s6', 'H', '14:20', 50], ['s6', 'S', '15:40', 60], ['s6', 'T', '17:10', 50],
  ['s7', 'F', '09:30', 40, '訪問リハ'], ['s7', 'N', '11:00', 40, '訪問リハ'], ['s7', 'P', '14:00', 40, '訪問リハ'], ['s7', 'Q', '15:30', 40, '訪問リハ'],
]

const SLOTS: Record<string, string[]> = {
  day: ['09:00', '10:30', '13:30', '15:00', '16:10'],
  early: ['08:30', '10:00', '13:00', '14:30'],
  late: ['11:00', '13:30', '15:30', '17:10'],
  half: ['09:00', '10:30'],
}
const SHIFT_START: Record<string, number> = { day: 540, early: 480, late: 630, half: 540 }
const PT_CLIENTS = ['F', 'N', 'P', 'Q', 'K', 'H']

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

export function buildDefaultVisits(roster: Record<string, Record<string, string>>): Visit[] {
  const visits: Visit[] = []
  for (const date of WEEK_DAYS) {
    let n = 0
    const push = (staffId: string, letter: string, start: string, dur: number, kind: VisitKind = '訪問看護') => {
      n++
      visits.push({
        id: `${date.slice(5).replace('-', '')}-${String(n).padStart(2, '0')}`,
        date,
        clientId: C(letter),
        staffId,
        start: toMin(start),
        end: toMin(start) + dur,
        kind,
        status: 'active',
      })
    }
    if (date === DEMO_TODAY) {
      TODAY_ROWS.forEach(([s, l, t, dur, k]) => push(s, l, t, dur, k))
      continue
    }
    const rand = rng(Number(date.replace(/-/g, '')))
    const usedPerClient: Record<string, number> = {}
    const clientBusy: Record<string, [number, number][]> = {}
    const weekend = weekdayIdx(date) === 0 || weekdayIdx(date) === 6
    for (const s of STAFF) {
      const code = roster[s.id]?.[date]
      if (!code || !SLOTS[code]) continue
      let slots = SLOTS[code]
      if (code === 'day') {
        // 1〜2枠を空けて、職員ごとに時間をずらす（代わりに入れる余地を作る）
        const drop = Math.floor(rand() * slots.length)
        slots = slots.filter((_, i) => i !== drop)
        if (rand() < 0.4) slots = slots.filter((_, i) => i !== Math.floor(rand() * slots.length))
      }
      if (weekend) slots = slots.slice(0, 3)
      const shift = [-10, 0, 10, 20][Math.floor(rand() * 4)]
      for (const t0 of slots) {
        const t = fmt(Math.max(toMin(t0) + shift, SHIFT_START[code]))
        const pool = s.role === '理学療法士' ? PT_CLIENTS : LETTERS
        const dur = s.role === '理学療法士' ? 40 : rand() < 0.6 ? 60 : 50
        const st = toMin(t)
        for (let tries = 0; tries < 30; tries++) {
          const l = pool[Math.floor(rand() * pool.length)]
          const used = usedPerClient[l] || 0
          const busy = clientBusy[l] || []
          if (used >= 2 || busy.some(([a, b]) => st < b + 60 && a < st + dur + 60)) continue
          usedPerClient[l] = used + 1
          clientBusy[l] = [...busy, [st, st + dur]]
          push(s.id, l, t, dur, s.role === '理学療法士' ? '訪問リハ' : '訪問看護')
          break
        }
      }
    }
  }
  return visits
}

export const staffById = (id: string | null | undefined) => STAFF.find((s) => s.id === id)
export const staffName = (id: string | null | undefined) => staffById(id)?.name ?? '未割当'
export const clientName = (id: string | null | undefined) => CLIENTS.find((c) => c.id === id)?.name ?? '—'
export const clientById = (id: string) => CLIENTS.find((c) => c.id === id)
