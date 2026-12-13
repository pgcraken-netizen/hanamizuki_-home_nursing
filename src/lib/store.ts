import { useSyncExternalStore } from 'react'
import type { Change, Disturbance, Draft, Plan, ShiftCode, Version, Visit } from './types'
import { DEFAULT_CODES, buildDefaultRoster, buildDefaultVisits } from './demo'
import { applyChanges, planMeta } from './engine'

export interface AppState {
  roster: Record<string, Record<string, string>>
  codes: ShiftCode[]
  versions: Version[]
  draft: Draft | null
  acks: Record<string, string[]> // versionId -> 確認した職員
  importedFrom: string
  work: Work | null
}

/** 変更案を検討中の作業状態 */
export interface Work {
  d: Disturbance
  attempt: number
  seen: string[]
  excluded: string[]
  locked: string[]
  plans: Plan[]
  selected: 'A' | 'B' | 'C' | null
}

const KEY = 'hanamizuki-plus-demo-v1'
export const BASE_ROSTER = buildDefaultRoster()
export const BASE_VISITS: Visit[] = buildDefaultVisits(BASE_ROSTER)

const initial = (): AppState => ({
  roster: structuredClone(BASE_ROSTER),
  codes: structuredClone(DEFAULT_CODES),
  versions: [],
  draft: null,
  acks: {},
  importedFrom: '2026年12月 勤務表.xlsx（取込済み）',
  work: null,
})

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...initial(), ...JSON.parse(raw) }
  } catch {
    /* noop */
  }
  return initial()
}

let state: AppState = load()
const subs = new Set<() => void>()

export function getState() {
  return state
}
export function setState(fn: (s: AppState) => AppState) {
  state = fn(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* noop */
  }
  subs.forEach((f) => f())
}
export function resetDemo() {
  setState(() => initial())
}
export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => sel(state),
  )
}

let cacheKey: Version[] | null = null
let cacheVal: Visit[] = BASE_VISITS
/** 公開済みの変更をすべて反映した訪問予定 */
export function currentVisits(s: AppState = state): Visit[] {
  if (cacheKey === s.versions) return cacheVal
  let v = BASE_VISITS
  for (const ver of s.versions) v = applyChanges(v, ver.changes)
  cacheKey = s.versions
  cacheVal = v
  return v
}
export function useVisits() {
  return useStore((s) => currentVisits(s))
}

export function nextVersionNo(s: AppState, date: string) {
  return s.versions.filter((v) => v.date === date).length + 2 // 第1版 = 取込時
}

export function publishDraft(): Version | null {
  const s = state
  if (!s.draft) return null
  const d = s.draft.disturbance
  const ver: Version = {
    id: `v${Date.now().toString(36)}`,
    date: d.date,
    no: nextVersionNo(s, d.date),
    createdAt: new Date().toISOString(),
    disturbance: d,
    planKey: s.draft.plan.key,
    planTitle: s.draft.plan.title,
    changes: s.draft.plan.changes,
  }
  setState((st) => ({ ...st, versions: [...st.versions, ver], draft: null }))
  return ver
}

// ---- リンク用の圧縮表現（利用者名などは入れず、番号のみ） ----
// [日, 版, 案, 外乱[種類,職員,利用者,範囲,上がり,出勤,新時刻,新日,理由,訪問], 変更[[訪問番号,職員番号,日,開始/5]...], 作成時刻(秒,36進)]
type Packed = [number, number, number, (number | null)[], number[][], string]
const TYPES: Disturbance['type'][] = ['staff_absent', 'staff_partial', 'client_cancel', 'client_time', 'client_date']
const REASONS: Disturbance['reason'][] = ['体調不良', '家庭の事情', '利用者都合', '入院', 'その他']
const RANGES = ['終日', '午前', '午後'] as const
const PLAN_KEYS = ['A', 'B', 'C'] as const
const dayOf = (d: string) => Number(d.slice(8, 10))
const dateOf = (n: number) => `2026-12-${String(n).padStart(2, '0')}`
const sNum = (id?: string | null) => (id ? Number(id.slice(1)) : 0)
const sId = (n: number | null | undefined) => (n ? `s${n}` : null)
const vIdx = (id?: string) => (id ? BASE_VISITS.findIndex((v) => v.id === id) : -1)
const opt = (n: number | null | undefined) => (n == null || n < 0 ? undefined : n)

const b64e = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const b64d = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/'))

export function packVersions(vs: Version[]): string {
  const packed: Packed[] = vs.map((v) => {
    const d = v.disturbance
    return [
      dayOf(v.date),
      v.no,
      PLAN_KEYS.indexOf(v.planKey),
      [
        TYPES.indexOf(d.type),
        sNum(d.staffId),
        d.clientId ? Number(d.clientId.slice(1)) : 0,
        d.range ? RANGES.indexOf(d.range) : -1,
        d.leaveAt ?? -1,
        d.arriveAt ?? -1,
        d.newStart ?? -1,
        d.newDate ? dayOf(d.newDate) : -1,
        REASONS.indexOf(d.reason),
        vIdx(d.visitId),
      ],
      v.changes.map((c) => [vIdx(c.visitId), c.after ? sNum(c.after.staffId) : -1, c.after ? dayOf(c.after.date) : 0, c.after ? c.after.start / 5 : 0]),
      Math.floor(new Date(v.createdAt).getTime() / 1000).toString(36),
    ]
  })
  return b64e(JSON.stringify(packed))
}

export function unpackVersions(k: string): Version[] | null {
  try {
    const arr = JSON.parse(b64d(k)) as Packed[]
    let visits = BASE_VISITS
    return arr.map((p, i) => {
      const [day, no, pk, dd, ch, created] = p
      const n = (x: number | null) => (x == null ? -1 : x)
      const d: Disturbance = {
        type: TYPES[n(dd[0])],
        date: dateOf(day),
        staffId: sId(dd[1]) ?? undefined,
        clientId: dd[2] ? `c${dd[2]}` : undefined,
        range: n(dd[3]) >= 0 ? RANGES[n(dd[3])] : undefined,
        leaveAt: opt(dd[4]),
        arriveAt: opt(dd[5]),
        newStart: opt(dd[6]),
        newDate: n(dd[7]) >= 0 ? dateOf(n(dd[7])) : undefined,
        reason: REASONS[n(dd[8])] ?? 'その他',
        visitId: n(dd[9]) >= 0 ? BASE_VISITS[n(dd[9])].id : undefined,
        input: 'manual',
      }
      if (!d.type) throw new Error('bad')
      const changes: Change[] = ch.map(([vi, sn, aday, st5]) => {
        const base = BASE_VISITS[vi]
        const o = visits.find((v) => v.id === base.id)!
        const after = sn === -1 ? null : { staffId: sId(sn), date: dateOf(aday), start: st5 * 5, end: st5 * 5 + (o.end - o.start) }
        const type: Change['type'] = []
        if (!after) type.push('cancel')
        else {
          if (after.staffId == null) type.push('unassigned')
          else if (after.staffId !== o.staffId) type.push('reassign')
          if (after.date !== o.date) type.push('date')
          if (after.start !== o.start) type.push('time')
        }
        return {
          visitId: o.id,
          clientId: o.clientId,
          kind: o.kind,
          type,
          before: { staffId: o.staffId, date: o.date, start: o.start, end: o.end },
          after,
        }
      })
      visits = applyChanges(visits, changes)
      const planKey = PLAN_KEYS[pk] ?? 'A'
      const createdAt = new Date(parseInt(created, 36) * 1000).toISOString()
      return { id: `link-${i}-${created}`, date: d.date, no, createdAt, disturbance: d, planKey, planTitle: planMeta(d, planKey).title, changes }
    })
  } catch {
    return null
  }
}
