// Excel / CSV 勤務表の読み取り。行＝職員、列＝日付、セル＝シフト記号。
import type { ShiftCode } from './types'
import { STAFF } from './demo'

export interface ImportCell {
  raw: string
  code: string | null // 読めなかったら null
}
export interface ImportRow {
  rawName: string
  staffId: string | null // 職員名が一致しなければ null
  cells: Record<string, ImportCell> // date -> cell
}
export interface ImportPreview {
  fileName: string
  dates: string[]
  rows: ImportRow[]
  problems: number
}

type Cell = string | number | boolean | Date | null | undefined

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') q = false
      else cur += ch
    } else if (ch === '"') q = true
    else if (ch === ',') {
      row.push(cur)
      cur = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cur)
      rows.push(row)
      row = []
      cur = ''
    } else cur += ch
  }
  if (cur || row.length) {
    row.push(cur)
    rows.push(row)
  }
  return rows
}

function headerToDate(h: Cell, year = 2026, month = 12): string | null {
  if (h instanceof Date) return h.toISOString().slice(0, 10)
  const s = String(h ?? '').normalize('NFKC').trim()
  let m = s.match(/^(\d{1,2})\/(\d{1,2})/)
  if (m) return `${year}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`
  m = s.match(/^(\d{1,2})(日)?(\(.\))?$/)
  if (m) return `${year}-${String(month).padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return null
}

export function matchCode(raw: string, codes: ShiftCode[]): string | null {
  const s = raw.normalize('NFKC').trim()
  if (!s) return null
  const c = codes.find((c) => c.symbols.map((x) => x.normalize('NFKC')).includes(s) || c.label === s)
  return c?.key ?? null
}

export function matchStaff(name: string): string | null {
  const s = name.normalize('NFKC').replace(/\s/g, '')
  return STAFF.find((st) => st.name === s)?.id ?? null
}

export function buildPreview(fileName: string, table: Cell[][], codes: ShiftCode[]): ImportPreview {
  // 日付が多く並ぶ行をヘッダーとみなす
  let headerIdx = 0
  let best = 0
  table.slice(0, 10).forEach((r, i) => {
    const n = r.filter((c) => headerToDate(c)).length
    if (n > best) {
      best = n
      headerIdx = i
    }
  })
  const header = table[headerIdx] ?? []
  const cols: { idx: number; date: string }[] = []
  header.forEach((h, i) => {
    const d = headerToDate(h)
    if (d && i > 0) cols.push({ idx: i, date: d })
  })
  const rows: ImportRow[] = []
  let problems = 0
  for (const r of table.slice(headerIdx + 1)) {
    const name = String(r[0] ?? '').trim()
    if (!name || /合計|人数/.test(name)) continue
    const staffId = matchStaff(name)
    if (!staffId) problems++
    const cells: Record<string, ImportCell> = {}
    for (const c of cols) {
      const raw = String(r[c.idx] ?? '').trim()
      const code = matchCode(raw, codes)
      if (!code) problems++
      cells[c.date] = { raw, code }
    }
    rows.push({ rawName: name, staffId, cells })
  }
  return { fileName, dates: cols.map((c) => c.date), rows, problems }
}

export async function readFile(file: File, codes: ShiftCode[]): Promise<ImportPreview> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv')) {
    const buf = await file.arrayBuffer()
    let text = new TextDecoder('utf-8').decode(buf)
    if (text.includes('�')) text = new TextDecoder('shift_jis').decode(buf)
    return buildPreview(file.name, parseCsv(text.replace(/^﻿/, '')), codes)
  }
  if (name.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser')
    const data = (await readSheet(file)) as Cell[][]
    return buildPreview(file.name, data, codes)
  }
  throw new Error('このデモでは .xlsx と .csv に対応しています（.xls は本番で対応予定）。')
}
