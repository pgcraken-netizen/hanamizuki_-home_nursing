// LINE用の連絡文を作る。利用者名・住所・病名は入れない。
import type { Disturbance, Version } from './types'
import { DEMO_TODAY, STAFF, staffName } from './demo'
import { fmt, mdw, compact, md } from './time'
import { packVersions } from './store'

export function reasonSentence(d: Disturbance): string {
  const staffSide = d.type === 'staff_absent' || d.type === 'staff_partial'
  switch (d.reason) {
    case '体調不良':
      return staffSide ? (d.type === 'staff_absent' ? '体調不良による欠勤のため' : '体調不良のため') : 'ご利用者様の体調により'
    case '家庭の事情':
      return '家庭の事情により'
    case '利用者都合':
      return 'ご利用者様のご都合により'
    case '入院':
      return 'ご利用者様の入院により'
    default:
      return '諸事情により'
  }
}

export function dayWord(date: string) {
  return date === DEMO_TODAY ? '本日' : `${md(date)}`
}

export function shareUrl(origin: string, ver: Version, all: Version[], staffId?: string) {
  const upto = all.slice(0, all.findIndex((v) => v.id === ver.id) + 1)
  const params = new URLSearchParams({ v: String(ver.no), k: packVersions(upto) })
  if (staffId) params.set('s', staffId)
  return `${origin}/d/${compact(ver.date)}?${params.toString()}`
}

interface StaffSummary {
  added: number[]
  removed: number[]
  timeChanged: [number, number][]
  postponed: [string, number][]
  receivedPostponed: [string, number][]
  cancelled: number[]
}

export function summarize(ver: Version): Map<string, StaffSummary> {
  const m = new Map<string, StaffSummary>()
  const get = (id: string) => {
    if (!m.has(id)) m.set(id, { added: [], removed: [], timeChanged: [], postponed: [], receivedPostponed: [], cancelled: [] })
    return m.get(id)!
  }
  for (const c of ver.changes) {
    const b = c.before
    const a = c.after
    if (!a) {
      if (b.staffId) get(b.staffId).cancelled.push(b.start)
      continue
    }
    if (a.date !== b.date) {
      if (b.staffId) get(b.staffId).postponed.push([a.date, a.start])
      if (a.staffId && a.staffId !== b.staffId) get(a.staffId).receivedPostponed.push([a.date, a.start])
      else if (a.staffId && a.staffId === b.staffId) {
        /* 同じ担当で別日 */
      }
      continue
    }
    if (a.staffId !== b.staffId) {
      if (b.staffId) get(b.staffId).removed.push(b.start)
      if (a.staffId) get(a.staffId).added.push(a.start)
    } else if (a.start !== b.start && a.staffId) {
      get(a.staffId).timeChanged.push([b.start, a.start])
    }
  }
  return m
}

function lineFor(sum: StaffSummary, ver: Version, sid: string): string {
  const parts: string[] = []
  const d = ver.disturbance
  if (sid === d.staffId && d.type === 'staff_absent' && (!d.range || d.range === '終日')) return 'お休みです（訪問は振り替え済み）'
  if (sum.added.length) parts.push(`訪問${sum.added.length}件追加（${sum.added.map(fmt).join('、')}）`)
  if (sum.timeChanged.length) parts.push(`時間変更${sum.timeChanged.length}件（${sum.timeChanged.map(([a, b]) => `${fmt(a)}→${fmt(b)}`).join('、')}）`)
  if (sum.removed.length) parts.push(`担当を外れる訪問${sum.removed.length}件（${sum.removed.map(fmt).join('、')}）`)
  if (sum.postponed.length) parts.push(`別日へ振替${sum.postponed.length}件（${sum.postponed.map(([dt, t]) => `${md(dt)} ${fmt(t)}`).join('、')}）`)
  if (sum.receivedPostponed.length) parts.push(`振替分の訪問追加（${sum.receivedPostponed.map(([dt, t]) => `${md(dt)} ${fmt(t)}`).join('、')}）`)
  if (sum.cancelled.length) parts.push(`訪問なし${sum.cancelled.length}件（${sum.cancelled.map(fmt).join('、')}）`)
  return parts.join('、')
}

export function groupMessage(ver: Version, url: string): string {
  const sums = summarize(ver)
  const lines = STAFF.filter((s) => sums.has(s.id) || s.id === ver.disturbance.staffId)
    .map((s) => {
      const l = lineFor(sums.get(s.id) ?? { added: [], removed: [], timeChanged: [], postponed: [], receivedPostponed: [], cancelled: [] }, ver, s.id)
      return l ? `・${s.name}さん：${l}` : ''
    })
    .filter(Boolean)
  return [
    `【花みずき＋ シフト更新】${mdw(ver.date)} 第${ver.no}版`,
    `${reasonSentence(ver.disturbance)}、${dayWord(ver.date)}の予定が変わりました。`,
    ...lines,
    '詳しくはこちら（変更点を色付きで表示します）',
    url,
  ].join('\n')
}

export function personalMessage(ver: Version, sid: string, url: string): string {
  const sums = summarize(ver)
  const sum = sums.get(sid)
  const l = sum ? lineFor(sum, ver, sid) : lineFor({ added: [], removed: [], timeChanged: [], postponed: [], receivedPostponed: [], cancelled: [] }, ver, sid)
  return [
    `${staffName(sid)}さん`,
    `【花みずき＋】${mdw(ver.date)}の予定が変わりました（第${ver.no}版）。`,
    `${reasonSentence(ver.disturbance)}、${l || '予定の確認をお願いします'}。`,
    'あなたの予定（変更点を色付き）はこちら',
    url,
  ].join('\n')
}

export function affectedStaff(ver: Version): string[] {
  const sums = summarize(ver)
  const ids = new Set(sums.keys())
  if (ver.disturbance.staffId) ids.add(ver.disturbance.staffId)
  return STAFF.map((s) => s.id).filter((id) => ids.has(id))
}

export const lineShareUrl = (text: string) => `https://line.me/R/share?text=${encodeURIComponent(text)}`
