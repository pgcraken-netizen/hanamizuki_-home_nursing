import type { Change, Version } from './types'

/** その日に関わる変更を、訪問ごとに「最初の変更前」と「最後の変更後」にまとめる */
export function changesForDate(versions: Version[], date: string): { latest: Version | null; changes: Change[] } {
  const m = new Map<string, Change>()
  let latest: Version | null = null
  for (const v of versions) {
    let touched = false
    for (const c of v.changes) {
      if (c.before.date !== date && c.after?.date !== date) continue
      touched = true
      const prev = m.get(c.visitId)
      m.set(c.visitId, prev ? { ...c, before: prev.before, type: [...new Set([...prev.type, ...c.type])] } : c)
    }
    if (touched || v.date === date) latest = v
  }
  return { latest, changes: [...m.values()] }
}

export function changedDates(versions: Version[]): Set<string> {
  const s = new Set<string>()
  versions.forEach((v) => {
    s.add(v.date)
    v.changes.forEach((c) => {
      s.add(c.before.date)
      if (c.after) s.add(c.after.date)
    })
  })
  return s
}

export function changeLabel(c: Change, viewStaff?: string | null, viewDate?: string): string {
  if (!c.after) return 'なし'
  if (c.after.staffId == null) return '要調整'
  if (viewStaff && c.before.staffId === viewStaff && c.after.staffId !== viewStaff) return '担当変更'
  if (viewDate && c.after.date === viewDate && c.before.date !== viewDate) return '追加'
  if (viewStaff && c.after.staffId === viewStaff && c.before.staffId !== viewStaff) return '追加'
  if (c.type.includes('date')) return '振替'
  if (c.type.includes('time')) return '時間変更'
  return '変更'
}
