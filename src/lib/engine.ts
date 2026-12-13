// 変更案を作るルールベースの簡単な探索。最適化やAIは使わない。
import type { Change, ChangeType, Disturbance, Plan, ShiftCode, Visit, VisitKind } from './types'
import { CLIENTS, STAFF, WEEK_END, clientName } from './demo'
import { addDays, fmt, overlaps, toMin } from './time'

export const TRAVEL_BUFFER = 15 // 訪問の間の移動時間（分）
const BREAK: [number, number] = [toMin('12:00'), toMin('13:00')]
const OFFSETS = Array.from({ length: 24 }, (_, i) => (i + 1) * 10).flatMap((m) => [m, -m]) // ±10〜240分

export interface EngineInput {
  visits: Visit[]
  roster: Record<string, Record<string, string>>
  codes: ShiftCode[]
  d: Disturbance
  excluded: string[] // 外す職員
  locked: string[] // 動かさない訪問
}

const roleFor = (kind: VisitKind) => (kind === '訪問リハ' ? '理学療法士' : '看護師')
const prio = (clientId: string) => CLIENTS.find((c) => c.id === clientId)?.priority ?? 'normal'

/** 外乱を反映した、その職員のその日の勤務可能時間 */
export function workWindow(
  roster: EngineInput['roster'],
  codes: ShiftCode[],
  d: Disturbance | null,
  staffId: string,
  date: string,
): [number, number] | null {
  const code = codes.find((c) => c.key === roster[staffId]?.[date])
  if (!code || !code.work || code.start == null || code.end == null) return null
  let s = code.start
  let e = code.end
  if (d && d.staffId === staffId && d.date === date) {
    if (d.type === 'staff_absent') {
      if (!d.range || d.range === '終日') return null
      if (d.range === '午前') s = Math.max(s, toMin('13:00'))
      if (d.range === '午後') e = Math.min(e, toMin('12:00'))
    }
    if (d.type === 'staff_partial') {
      if (d.leaveAt != null) e = Math.min(e, d.leaveAt)
      if (d.arriveAt != null) s = Math.max(s, d.arriveAt)
    }
  }
  return s < e ? [s, e] : null
}

class Board {
  v: Map<string, Visit>
  input: EngineInput
  constructor(visits: Visit[], input: EngineInput) {
    this.input = input
    this.v = new Map(visits.map((x) => [x.id, { ...x }]))
  }
  get(id: string) {
    return this.v.get(id)!
  }
  staffDay(staffId: string, date: string, except?: string) {
    return [...this.v.values()].filter(
      (x) => x.status === 'active' && x.staffId === staffId && x.date === date && x.id !== except,
    )
  }
  load(staffId: string, date: string) {
    return this.staffDay(staffId, date).length
  }
  canPlace(staffId: string, date: string, start: number, end: number, visit: Visit): boolean {
    const st = STAFF.find((s) => s.id === staffId)
    if (!st || st.role !== roleFor(visit.kind)) return false
    if (this.input.excluded.includes(staffId)) return false
    const w = workWindow(this.input.roster, this.input.codes, this.input.d, staffId, date)
    if (!w || start < w[0] || end > w[1]) return false
    if (overlaps(start, end, BREAK[0], BREAK[1])) return false
    for (const o of this.staffDay(staffId, date, visit.id)) {
      if (overlaps(start - TRAVEL_BUFFER, end + TRAVEL_BUFFER, o.start, o.end)) return false
    }
    for (const o of this.v.values()) {
      if (o.id === visit.id || o.status !== 'active' || o.clientId !== visit.clientId || o.date !== date) continue
      if (overlaps(start - 30, end + 30, o.start, o.end)) return false
    }
    return true
  }
  place(id: string, staffId: string | null, date: string, start: number) {
    const x = this.get(id)
    const dur = x.end - x.start
    this.v.set(id, { ...x, staffId, date, start, end: start + dur })
  }
  cancel(id: string) {
    this.v.set(id, { ...this.get(id), status: 'cancelled' })
  }
  /** その職員で、元の時刻に近い空き時間を探す */
  nearest(staffId: string, date: string, visit: Visit, base: number, allowSame = true): number | null {
    const dur = visit.end - visit.start
    const offs = allowSame ? [0, ...OFFSETS] : OFFSETS
    for (const o of offs) {
      const s = base + o
      if (this.canPlace(staffId, date, s, s + dur, visit)) return s
    }
    return null
  }
}

interface Item {
  id: string
  date: string // 置く日
  fixedStart?: number // 時刻が決まっている（利用者の希望など）
  pref?: string | null // 優先したい担当
}

function continuity(visits: Visit[], staffId: string, clientId: string) {
  return visits.filter((v) => v.staffId === staffId && v.clientId === clientId).length
}

function eligibleStaff(kind: VisitKind) {
  return STAFF.filter((s) => s.role === roleFor(kind))
}

function affectedItems(input: EngineInput): { items: Item[]; cancelId?: string; error?: string } {
  const { d, visits } = input
  const active = visits.filter((v) => v.status === 'active')
  if (d.type === 'staff_absent' || d.type === 'staff_partial') {
    const w = workWindow(input.roster, input.codes, d, d.staffId!, d.date)
    const list = active
      .filter((v) => v.staffId === d.staffId && v.date === d.date)
      .filter((v) => !w || v.start < w[0] || v.end > w[1])
      .sort((a, b) => a.start - b.start)
    if (!list.length) return { items: [], error: 'この条件で影響を受ける訪問はありません。' }
    return { items: list.map((v) => ({ id: v.id, date: v.date })) }
  }
  const target =
    active.find((v) => v.id === d.visitId) ??
    active.filter((v) => v.clientId === d.clientId && v.date === d.date).sort(visitOrder)[0]
  if (!target) return { items: [], error: `${clientName(d.clientId)}の${d.date.slice(5).replace('-', '/')}の訪問が見つかりません。` }
  if (d.type === 'client_cancel') return { items: [], cancelId: target.id }
  if (d.type === 'client_time') {
    if (d.newStart == null) return { items: [], error: '新しい時刻を選んでください。' }
    return { items: [{ id: target.id, date: target.date, fixedStart: d.newStart, pref: target.staffId }] }
  }
  if (!d.newDate) return { items: [], error: '新しい日にちを選んでください。' }
  return { items: [{ id: target.id, date: d.newDate, pref: target.staffId }] }
}

type Strategy = 'A' | 'B' | 'C'

/** 同じ日に複数の訪問がある利用者は、訪問看護→時刻の順で最初の訪問を対象にする */
export const visitOrder = (a: Visit, b: Visit) => (a.kind === b.kind ? 0 : a.kind === '訪問看護' ? -1 : 1) || a.start - b.start

function bit(k: number, i: number) {
  return (k >> i) & 1
}

/** 時刻を変えずに、空いている職員へ */
function placeSameTime(b: Board, input: EngineInput, item: Item, k: number, i: number, warnings: string[], allowShift = true) {
  const v = b.get(item.id)
  const start = item.fixedStart ?? v.start
  const cands = eligibleStaff(v.kind)
    .filter((s) => b.canPlace(s.id, item.date, start, start + (v.end - v.start), v))
    .sort(
      (x, y) =>
        b.load(x.id, item.date) - b.load(y.id, item.date) ||
        continuity(input.visits, y.id, v.clientId) - continuity(input.visits, x.id, v.clientId),
    )
  if (cands.length) {
    const pick = cands[Math.min(cands.length - 1, bit(k, i))]
    b.place(v.id, pick.id, item.date, start)
    return
  }
  if (allowShift && item.fixedStart == null && !input.locked.includes(v.id)) {
    const order = eligibleStaff(v.kind).sort((x, y) => b.load(x.id, item.date) - b.load(y.id, item.date))
    for (const s of order) {
      const t = b.nearest(s.id, item.date, v, start, false)
      if (t != null) {
        b.place(v.id, s.id, item.date, t)
        warnings.push(`${clientName(v.clientId)}は同じ時刻に入れる職員がいないため、時間変更が必要です。`)
        return
      }
    }
  }
  b.place(v.id, null, item.date, start)
  warnings.push(`${clientName(v.clientId)}（${fmt(start)}）は入れる職員が見つかりません。手動で調整してください。`)
}

/** 担当の継続・負担の少なさを優先し、時刻をずらして入れる */
function placeShift(b: Board, input: EngineInput, item: Item, k: number, i: number, warnings: string[]) {
  const v = b.get(item.id)
  const base = item.fixedStart ?? v.start
  const dateOk = (sid: string) => workWindow(input.roster, input.codes, input.d, sid, item.date) != null
  let order = eligibleStaff(v.kind)
    .filter((s) => dateOk(s.id) && !input.excluded.includes(s.id))
    .sort(
      (x, y) =>
        (y.id === item.pref ? 1 : 0) - (x.id === item.pref ? 1 : 0) ||
        continuity(input.visits, y.id, v.clientId) - continuity(input.visits, x.id, v.clientId) ||
        b.load(x.id, item.date) - b.load(y.id, item.date),
    )
  if (bit(k, i) && order.length > 1) order = [order[1], order[0], ...order.slice(2)]
  const locked = input.locked.includes(v.id) || item.fixedStart != null
  for (const s of order) {
    const t = locked
      ? b.canPlace(s.id, item.date, base, base + v.end - v.start, v)
        ? base
        : null
      : b.nearest(s.id, item.date, v, base)
    if (t != null) {
      b.place(v.id, s.id, item.date, t)
      return
    }
  }
  placeSameTime(b, input, item, 0, 0, warnings)
}

/** 決まった時刻に担当そのまま入れ、ぶつかる訪問を押し出す */
function placeKeepStaff(
  b: Board,
  input: EngineInput,
  item: Item,
  mode: 'shift' | 'postpone',
  k: number,
  warnings: string[],
): boolean {
  const v = b.get(item.id)
  const sid = item.pref
  const start = item.fixedStart ?? v.start
  const end = start + (v.end - v.start)
  if (!sid || input.excluded.includes(sid)) return false
  const w = workWindow(input.roster, input.codes, input.d, sid, item.date)
  if (!w || start < w[0] || end > w[1]) return false
  const bumped = b
    .staffDay(sid, item.date, v.id)
    .filter((o) => overlaps(start - TRAVEL_BUFFER, end + TRAVEL_BUFFER, o.start, o.end))
  if (bumped.some((o) => input.locked.includes(o.id))) return false
  const oldStart = v.start
  const oldDate = v.date
  // いったん外してから置く
  bumped.forEach((o) => b.place(o.id, null, o.date, o.start))
  if (!b.canPlace(sid, item.date, start, end, v)) {
    bumped.forEach((o) => b.place(o.id, sid, o.date, o.start))
    return false
  }
  b.place(v.id, sid, item.date, start)
  bumped.forEach((o, i) => {
    const ov = b.get(o.id)
    if (mode === 'shift') {
      // 空いた元の時刻を最優先で使う
      if (oldDate === item.date && b.canPlace(sid, ov.date, oldStart, oldStart + ov.end - ov.start, ov)) {
        b.place(ov.id, sid, ov.date, oldStart)
        return
      }
      const t = b.nearest(sid, ov.date, ov, ov.start, false)
      if (t != null) {
        b.place(ov.id, sid, ov.date, t)
        return
      }
      placeSameTime(b, input, { id: ov.id, date: ov.date }, k, i, warnings)
    } else {
      if (prio(ov.clientId) !== 'high' && postpone(b, input, ov.id, warnings)) return
      placeSameTime(b, input, { id: ov.id, date: ov.date }, k, i, warnings, false)
    }
  })
  return true
}

/** 翌日以降（対象週内）に振り替える */
function postpone(b: Board, input: EngineInput, id: string, _w: string[]): boolean {
  const v = b.get(id)
  for (let n = 1; n <= 3; n++) {
    const date = addDays(v.date, n)
    if (date > WEEK_END) break
    const order = eligibleStaff(v.kind).sort(
      (x, y) =>
        continuity(input.visits, y.id, v.clientId) - continuity(input.visits, x.id, v.clientId) ||
        b.load(x.id, date) - b.load(y.id, date),
    )
    for (const s of order) {
      const t = b.nearest(s.id, date, v, v.start)
      if (t != null) {
        b.place(v.id, s.id, date, t)
        return true
      }
    }
  }
  return false
}

function runStrategy(input: EngineInput, strat: Strategy, k: number): { board: Board; warnings: string[]; note?: string } {
  const b = new Board(input.visits, input)
  const warnings: string[] = []
  const { items, cancelId } = affectedItems(input)
  const d = input.d

  if (d.type === 'client_cancel' && cancelId) {
    const x = b.get(cancelId)
    b.cancel(cancelId)
    if (strat === 'B' && x.staffId) {
      // 後の訪問を前倒し
      const later = b
        .staffDay(x.staffId, x.date)
        .filter((o) => o.start > x.start && !input.locked.includes(o.id))
        .sort((p, q) => p.start - q.start)
      let moved = 0
      later.forEach((o, i) => {
        if (k > 0 && i === later.length - 1 && later.length > 1) return
        for (let t = x.start; t <= o.start - 30; t += 10) {
          if (b.canPlace(x.staffId!, o.date, t, t + o.end - o.start, o)) {
            b.place(o.id, x.staffId!, o.date, t)
            moved++
            break
          }
        }
      })
      if (!moved) return { board: b, warnings, note: '前倒しできる訪問がありませんでした。' }
    }
    if (strat === 'C' && x.staffId) {
      // 忙しい職員の訪問を、空いた職員へ
      const role = STAFF.find((s) => s.id === x.staffId)!.role
      const others = STAFF.filter((s) => s.role === role && s.id !== x.staffId).sort(
        (p, q) => b.load(q.id, x.date) - b.load(p.id, x.date),
      )
      const cands: Visit[] = []
      for (const s of others) {
        for (const o of b.staffDay(s.id, x.date)) {
          if (input.locked.includes(o.id)) continue
          if (b.load(s.id, x.date) <= b.load(x.staffId, x.date)) continue
          if (b.canPlace(x.staffId, x.date, o.start, o.end, o)) cands.push(o)
        }
      }
      const pick = cands[k % Math.max(cands.length, 1)]
      if (pick) b.place(pick.id, x.staffId, pick.date, pick.start)
      else return { board: b, warnings, note: '負担を移せる訪問がありませんでした。' }
    }
    return { board: b, warnings }
  }

  // 影響を受ける訪問をいったん外す
  items.forEach((it) => {
    const v = b.get(it.id)
    b.place(it.id, null, v.date, v.start)
  })

  if (d.type === 'client_time') {
    const it = items[0]
    if (strat === 'A') placeSameTime(b, input, it, k, 0, warnings)
    else if (!placeKeepStaff(b, input, it, strat === 'B' ? 'shift' : 'postpone', k, warnings)) {
      placeSameTime(b, input, it, k + 1, 0, warnings)
      return { board: b, warnings, note: '担当者のままでは入れられないため、別の職員にしました。' }
    }
    return { board: b, warnings }
  }

  if (d.type === 'client_date') {
    const it = items[0]
    if (strat === 'A') placeSameTime(b, input, it, k, 0, warnings)
    else if (strat === 'B') placeShift(b, input, it, k, 0, warnings)
    else {
      const v = b.get(it.id)
      const order = eligibleStaff(v.kind)
        .filter((s) => !input.excluded.includes(s.id))
        .sort((x, y) => b.load(x.id, it.date) - b.load(y.id, it.date))
      let done = false
      for (const s of order.slice(k % Math.max(order.length, 1)).concat(order)) {
        const t = b.nearest(s.id, it.date, v, v.start)
        if (t != null && b.load(s.id, it.date) < 6) {
          b.place(v.id, s.id, it.date, t)
          done = true
          break
        }
      }
      if (!done) placeSameTime(b, input, it, 0, 0, warnings)
    }
    return { board: b, warnings }
  }

  // 職員の休み・一部不在
  if (strat === 'A') items.forEach((it, i) => placeSameTime(b, input, it, k, i, warnings))
  if (strat === 'B') items.forEach((it, i) => placeShift(b, input, it, k, i, warnings))
  if (strat === 'C') {
    const pool = items
      .filter((it) => !input.locked.includes(it.id) && prio(b.get(it.id).clientId) !== 'high')
      .sort((x, y) => {
        const r = { low: 0, normal: 1, high: 2 }
        return r[prio(b.get(x.id).clientId)] - r[prio(b.get(y.id).clientId)]
      })
    let chosen: Item[]
    if (k === 0) {
      chosen = pool.filter((it) => prio(b.get(it.id).clientId) === 'low')
      if (!chosen.length && pool[0]) chosen = [pool[0]]
    } else chosen = pool.length ? [pool[(k - 1) % pool.length]] : []
    const ids = new Set<string>()
    chosen.forEach((it) => {
      if (postpone(b, input, it.id, warnings)) ids.add(it.id)
    })
    items.filter((it) => !ids.has(it.id)).forEach((it, i) => placeSameTime(b, input, it, 0, i, warnings))
    if (!ids.size) return { board: b, warnings, note: '別日に回せる訪問がなかったため、代わりの職員で埋めました。' }
  }
  return { board: b, warnings }
}

export function diff(before: Visit[], after: Map<string, Visit>): Change[] {
  const out: Change[] = []
  for (const o of before) {
    const n = after.get(o.id)
    if (!n) continue
    const t: ChangeType[] = []
    if (n.status === 'cancelled' && o.status !== 'cancelled') t.push('cancel')
    else {
      if (n.staffId == null && o.staffId != null) t.push('unassigned')
      else if (n.staffId !== o.staffId) t.push('reassign')
      if (n.date !== o.date) t.push('date')
      if (n.start !== o.start) t.push('time')
    }
    if (!t.length) continue
    out.push({
      visitId: o.id,
      clientId: o.clientId,
      kind: o.kind,
      type: t,
      before: { staffId: o.staffId, date: o.date, start: o.start, end: o.end },
      after: n.status === 'cancelled' ? null : { staffId: n.staffId, date: n.date, start: n.start, end: n.end },
    })
  }
  return out.sort((a, b) => a.before.start - b.before.start)
}

const sig = (ch: Change[]) =>
  ch
    .map((c) => `${c.visitId}:${c.after ? `${c.after.staffId}@${c.after.date}T${c.after.start}` : 'x'}`)
    .sort()
    .join('|')

export function planMeta(d: Disturbance, key: Strategy): { title: string; concept: string } {
  if (d.type === 'client_cancel')
    return {
      A: { title: 'キャンセルのみ', concept: 'ほかの予定は動かさない。空いた時間は記録・休憩に' },
      B: { title: '後の訪問を前倒し', concept: '担当職員の後の訪問を空いた時間へ。早く終われる' },
      C: { title: '忙しい人の訪問を移す', concept: '件数の多い職員の訪問を、空いた職員へ移して平準化' },
    }[key]
  if (d.type === 'client_time')
    return {
      A: { title: '空いている職員が入る', concept: '希望の時刻に空いている職員が入る。ほかは動かさない' },
      B: { title: '担当そのまま・時間をずらす', concept: 'いつもの担当が継続。ぶつかる訪問の時間を調整' },
      C: { title: '担当そのまま・別日へ', concept: 'いつもの担当が継続。ぶつかる訪問は別日か別の職員へ' },
    }[key]
  if (d.type === 'client_date')
    return {
      A: { title: '同じ時刻で入る', concept: '希望日の同じ時刻に、空いている職員が入る' },
      B: { title: '担当そのまま・時間調整', concept: 'いつもの担当を優先し、空いている時間に入れる' },
      C: { title: '負担の少ない職員へ', concept: '希望日に件数の少ない職員へ回す' },
    }[key]
  return {
    A: { title: '代わりに入る', concept: '同じ職種で空いている職員が代わる。時間は変えない' },
    B: { title: '時間をずらす', concept: '担当の継続と負担の偏りを優先し、時間変更をお願いする' },
    C: { title: '日をずらす・減らす', concept: '当日の負担を最小に。急がない訪問を別日へ振り替える' },
  }[key]
}

export function checkInput(input: EngineInput): string | null {
  return affectedItems(input).error ?? null
}

/** 3案を作る。attempt を増やすと、すでに出した案と違う組み合わせを探す */
export function generatePlans(input: EngineInput, attempt: number, seen: Set<string>): Plan[] {
  const taken = new Set<string>()
  const plans: Plan[] = []
  for (const key of ['A', 'B', 'C'] as Strategy[]) {
    let chosen: Plan | null = null
    let fallback: Plan | null = null
    let unseenWithGaps: Plan | null = null
    for (let k = attempt; k < attempt + 24; k++) {
      const r = runStrategy(input, key, k)
      const changes = diff(input.visits, r.board.v)
      const s = sig(changes)
      const p: Plan = { key, ...planMeta(input.d, key), changes, warnings: [...new Set(r.warnings)], note: r.note, signature: s }
      if (!fallback) fallback = p
      if (!seen.has(s) && !taken.has(s)) {
        // 担当が決まらない訪問がない案を優先
        if (!changes.some((c) => c.after && c.after.staffId == null)) {
          chosen = p
          break
        }
        if (!unseenWithGaps) unseenWithGaps = p
      }
    }
    if (!chosen && unseenWithGaps) chosen = unseenWithGaps
    if (!chosen && fallback) {
      chosen = { ...fallback, note: (fallback.note ? fallback.note + ' ' : '') + 'これ以上の別の組み合わせは見つかりませんでした。' }
    }
    if (chosen) {
      taken.add(chosen.signature)
      plans.push(chosen)
    }
  }
  return plans
}

export function applyChanges(visits: Visit[], changes: Change[]): Visit[] {
  const m = new Map(changes.map((c) => [c.visitId, c]))
  return visits.map((v) => {
    const c = m.get(v.id)
    if (!c) return v
    if (!c.after) return { ...v, status: 'cancelled' }
    return { ...v, staffId: c.after.staffId, date: c.after.date, start: c.after.start, end: c.after.end }
  })
}

export function planStats(plan: Plan, visits: Visit[]) {
  const changed = plan.changes.length
  const timeChanged = plan.changes.filter((c) => c.type.includes('time') && !c.type.includes('date')).length
  const postponed = plan.changes.filter((c) => c.type.includes('date')).length
  const unassigned = plan.changes.filter((c) => c.after && c.after.staffId == null).length
  const after = applyChanges(visits, plan.changes)
  const dates = new Set(plan.changes.flatMap((c) => [c.before.date, c.after?.date].filter(Boolean) as string[]))
  const loads: { staffId: string; date: string; before: number; after: number }[] = []
  for (const date of dates) {
    for (const s of STAFF) {
      const b = visits.filter((v) => v.status === 'active' && v.staffId === s.id && v.date === date).length
      const a = after.filter((v) => v.status === 'active' && v.staffId === s.id && v.date === date).length
      if (a !== b) loads.push({ staffId: s.id, date, before: b, after: a })
    }
  }
  return { changed, timeChanged, postponed, unassigned, loads }
}
