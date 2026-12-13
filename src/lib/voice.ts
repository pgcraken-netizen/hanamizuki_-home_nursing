// 音声で話した文章から、外乱の種類・対象・日付・時刻・理由を読み取る（ルールベース）
import type { Disturbance, DisturbanceType, Reason } from './types'
import { CLIENTS, DEMO_TODAY, STAFF } from './demo'
import { addDays, weekdayIdx } from './time'

const KANA_LETTERS: [RegExp, string][] = [
  [/(エー|えー|えい|エイ)/g, 'A'],
  [/(ビー|びー)/g, 'B'],
  [/(シー|しー)/g, 'C'],
  [/(ディー|でぃー|デー)/g, 'D'],
  [/(イー|いー)/g, 'E'],
  [/(エフ|えふ)/g, 'F'],
  [/(ジー|じー)/g, 'G'],
  [/(エイチ|えいち|エッチ)/g, 'H'],
  [/(アイ|あい)(?=さま|様)/g, 'I'],
  [/(ジェイ|じぇい|ジェー)/g, 'J'],
  [/(ケー|けー|ケイ)/g, 'K'],
  [/(エル|える)/g, 'L'],
  [/(エム|えむ)/g, 'M'],
  [/(エヌ|えぬ)/g, 'N'],
  [/(オー|おー)(?=さま|様)/g, 'O'],
  [/(ピー|ぴー)/g, 'P'],
  [/(キュー|きゅー)/g, 'Q'],
  [/(アール|あーる)/g, 'R'],
  [/(エス|えす)/g, 'S'],
  [/(ティー|てぃー)/g, 'T'],
]

const KANJI_NUM: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }

function kanjiToNum(s: string) {
  // 十二 → 12, 二十 → 20 程度の簡易変換
  return s.replace(/[一二三四五六七八九十]+/g, (m) => {
    if (m === '十') return '10'
    if (m.startsWith('十')) return String(10 + (KANJI_NUM[m[1]] ?? 0))
    if (m.includes('十')) {
      const [a, b] = m.split('十')
      return String((KANJI_NUM[a] ?? 1) * 10 + (b ? KANJI_NUM[b] ?? 0 : 0))
    }
    return m
      .split('')
      .map((c) => KANJI_NUM[c] ?? '')
      .join('')
  })
}

export function normalize(text: string): string {
  let t = text.normalize('NFKC')
  t = t.replace(/(さん|様|さま)/g, (m) => (m === 'さま' ? '様' : m))
  for (const [re, l] of KANA_LETTERS) t = t.replace(re, l)
  t = kanjiToNum(t)
  t = t.replace(/[a-z]/g, (c) => c.toUpperCase())
  return t
}

const toHourMin = (h: number, m: number, pm: boolean) => {
  let hh = h
  if (pm && hh < 12) hh += 12
  if (!pm && hh >= 1 && hh <= 7) hh += 12 // 訪問時間帯の「3時」は15時とみなす
  return hh * 60 + m
}

function times(t: string): number[] {
  const out: number[] = []
  const re = /(午後|午前)?\s*(\d{1,2})(?:時|:)(半|(\d{1,2})分?)?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    const min = m[3] === '半' ? 30 : m[4] ? Number(m[4]) : 0
    out.push(toHourMin(Number(m[2]), min, m[1] === '午後'))
  }
  return out
}

function findDate(t: string, base: string): string | undefined {
  if (/明後日|あさって/.test(t)) return addDays(base, 2)
  if (/明日|あした/.test(t)) return addDays(base, 1)
  const md = t.match(/(\d{1,2})月(\d{1,2})日/) ?? t.match(/(\d{1,2})\/(\d{1,2})/)
  if (md) return `2026-${String(md[1]).padStart(2, '0')}-${String(md[2]).padStart(2, '0')}`
  return undefined
}

const WEEK = ['日', '月', '火', '水', '木', '金', '土']
function weekdayDates(t: string, base: string): string[] {
  const out: string[] = []
  const re = /([月火水木金土日])曜/g
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    const target = WEEK.indexOf(m[1])
    let diff = target - weekdayIdx(base)
    if (diff < 0) diff += 7
    out.push(addDays(base, diff))
  }
  return out
}

function reasonOf(t: string, type: DisturbanceType): Reason {
  if (/入院/.test(t)) return '入院'
  if (/熱|体調|風邪|かぜ|病院|具合|腹痛|頭痛|インフル|コロナ/.test(t)) return '体調不良'
  if (/子ども|子供|こども|迎え|家族|家庭|親|介護|学校|保育/.test(t)) return '家庭の事情'
  if (type.startsWith('client')) return '利用者都合'
  return 'その他'
}

export interface ParseResult {
  d: Partial<Disturbance>
  found: string[]
}

export function parseUtterance(raw: string, today = DEMO_TODAY): ParseResult {
  const t = normalize(raw)
  const found: string[] = []
  const staffM = t.match(/職員\s*([A-G])/) ?? t.match(/([A-G])\s*さん/)
  const clientM = t.match(/([A-T])\s*様/)
  const staff = staffM ? STAFF.find((s) => s.name === `職員${staffM[1]}`) : undefined
  const client = clientM ? CLIENTS.find((c) => c.name === `${clientM[1]}様`) : undefined
  const ts = times(t)
  const date = findDate(t, today)
  const wds = weekdayDates(t, today)

  let type: DisturbanceType | undefined
  const d: Partial<Disturbance> = {}
  if (client) {
    if (/キャンセル|中止|お休み|休み|なし|なくなっ/.test(t) && ts.length < 2) type = 'client_cancel'
    else if (ts.length >= 2 || /時間|時に|時から/.test(t)) type = 'client_time'
    else if (wds.length || /日にち|別の日|曜/.test(t)) type = 'client_date'
    else type = 'client_cancel'
    d.clientId = client.id
    found.push(`対象：${client.name}`)
  } else if (staff) {
    if (/上が|早退|帰|抜け|以降|から不在|遅れ|遅刻|から出勤/.test(t) && ts.length) type = 'staff_partial'
    else type = 'staff_absent'
    d.staffId = staff.id
    found.push(`対象：${staff.name}`)
  }
  if (!type) return { d: {}, found: ['種類と対象が読み取れませんでした。下のボタンで選んでください。'] }
  d.type = type
  d.date = date ?? (type === 'client_date' && wds.length >= 2 ? wds[0] : today)
  if (type === 'staff_absent') {
    d.range = /午前/.test(t) ? '午前' : /午後/.test(t) ? '午後' : '終日'
  }
  if (type === 'staff_partial') {
    if (/遅れ|遅刻|から出勤/.test(t)) d.arriveAt = ts[0]
    else d.leaveAt = ts[0]
  }
  if (type === 'client_time') {
    d.newStart = ts.length >= 2 ? ts[1] : ts[0]
  }
  if (type === 'client_date') {
    d.newDate = wds.length >= 2 ? wds[1] : wds[0] ?? addDays(d.date, 1)
    if (wds.length >= 2 && !date) d.date = wds[0]
  }
  d.reason = reasonOf(t, type)
  return { d, found }
}

export const SAMPLE_UTTERANCES = [
  '職員Bさん、熱で今日休みです',
  'C様から、今日13時を15時にしてほしいと電話がありました',
  '職員Dさん、子どもの迎えで14時に上がります',
]
