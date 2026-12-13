import type { ReactNode } from 'react'
import type { Change, Visit } from '../lib/types'
import { STAFF, clientName, staffName } from '../lib/demo'
import { fmt, md } from '../lib/time'
import { changeLabel } from '../lib/changes'
import { useStore } from '../lib/store'
import { Avatar, Icon } from './ui'

interface Props {
  date: string
  visits: Visit[]
  changes: Change[]
  onlyChanged?: boolean
  staffFilter?: string[]
}

function oldText(c: Change, date: string) {
  const b = c.before
  return `${b.date !== date ? md(b.date) + ' ' : ''}${fmt(b.start)} ${staffName(b.staffId)}`
}

export function VisitRow({ v, change, date, staffId }: { v: Visit; change?: Change; date: string; staffId: string | null }) {
  const label = change ? changeLabel(change, staffId, date) : null
  return (
    <li className={`visit ${change ? 'chg' : ''} ${v.staffId == null ? 'unassigned' : ''}`}>
      <div className="time">
        {fmt(v.start)}
        <small>〜{fmt(v.end)}</small>
      </div>
      <div>
        <div className="who">{clientName(v.clientId)}</div>
        <div className="what">{v.kind}</div>
        {change && (
          <div className="old">
            {oldText(change, date)}
          </div>
        )}
      </div>
      {label && (
        <span className="chip solid">
          <Icon.flower />
          {label}
        </span>
      )}
    </li>
  )
}

export function GhostRow({ c, date }: { c: Change; date: string }) {
  const a = c.after
  return (
    <li className="visit ghost">
      <div className="time">
        {fmt(c.before.start)}
        <small>〜{fmt(c.before.end)}</small>
      </div>
      <div>
        <div className="who">{clientName(c.clientId)}</div>
        <div className="what" style={{ textDecoration: 'none' }}>
          {a ? (
            <>
              <span className="arrow">→ </span>
              {a.date !== date ? `${md(a.date)} ` : ''}
              {fmt(a.start)} {staffName(a.staffId)}
            </>
          ) : (
            '訪問なし（キャンセル）'
          )}
        </div>
      </div>
      <span className="chip gray">{a ? (a.date !== date ? '振替' : '担当変更') : 'なし'}</span>
    </li>
  )
}

export function DayList({ date, visits, changes, onlyChanged, staffFilter }: Props) {
  const roster = useStore((s) => s.roster)
  const codes = useStore((s) => s.codes)
  const chMap = new Map(changes.map((c) => [c.visitId, c]))
  const dayVisits = visits.filter((v) => v.date === date && v.status === 'active')
  const unassigned = dayVisits.filter((v) => v.staffId == null)
  const staffList = STAFF.filter((s) => !staffFilter || staffFilter.includes(s.id))

  return (
    <div>
      {unassigned.length > 0 && (
        <div className="staff-card changed" style={{ marginBottom: 12 }}>
          <div className="staff-head" style={{ background: 'var(--warning-bg)' }}>
            <span className="chip warn">
              <Icon.alert />
              要調整
            </span>
            <span className="staff-name">担当が決まっていない訪問</span>
          </div>
          <ul className="visit-list">
            {unassigned.map((v) => (
              <VisitRow key={v.id} v={v} change={chMap.get(v.id)} date={date} staffId={null} />
            ))}
          </ul>
        </div>
      )}
      {staffList.map((s) => {
        const code = codes.find((c) => c.key === roster[s.id]?.[date])
        const mine = dayVisits.filter((v) => v.staffId === s.id).sort((a, b) => a.start - b.start)
        const ghosts = changes.filter(
          (c) => c.before.staffId === s.id && c.before.date === date && (!c.after || c.after.staffId !== s.id || c.after.date !== date),
        )
        const changed = mine.some((v) => chMap.has(v.id)) || ghosts.length > 0
        if (onlyChanged && !changed) return null
        type Item = { t: number; el: ReactNode }
        const items: Item[] = [
          ...mine.map((v) => ({ t: v.start, el: <VisitRow key={v.id} v={v} change={chMap.get(v.id)} date={date} staffId={s.id} /> })),
          ...ghosts.map((c) => ({ t: c.before.start + 0.5, el: <GhostRow key={'g' + c.visitId} c={c} date={date} /> })),
        ].sort((a, b) => a.t - b.t)
        const off = !code?.work
        const absent = ghosts.length > 0 && mine.length === 0 && !off
        return (
          <section key={s.id} className={`staff-card ${changed ? 'changed' : ''}`}>
            <div className="staff-head">
              <Avatar name={s.name} role={s.role} off={off} />
              <div className="grow">
                <div className="staff-name">
                  {s.name}
                  {s.role === '理学療法士' && (
                    <span className="chip info" style={{ marginLeft: 6 }}>
                      PT
                    </span>
                  )}
                </div>
                <div className="sub num">
                  {code?.label ?? '—'}
                  {code?.work && code.start != null ? `　${fmt(code.start)}–${fmt(code.end!)}` : ''}
                  {!off && `　訪問${mine.length}件`}
                </div>
              </div>
              {changed && <span className="chip solid">変更あり</span>}
              {absent && <span className="chip gray">不在</span>}
            </div>
            {items.length ? <ul className="visit-list">{items.map((i) => i.el)}</ul> : <div className="empty">{off ? 'お休み' : '訪問の予定はありません'}</div>}
          </section>
        )
      })}
    </div>
  )
}

const T0 = 8 * 60
const T1 = 19 * 60
const pct = (m: number) => `${((m - T0) / (T1 - T0)) * 100}%`

export function Timeline({ date, visits, changes }: Props) {
  const roster = useStore((s) => s.roster)
  const codes = useStore((s) => s.codes)
  const chMap = new Map(changes.map((c) => [c.visitId, c]))
  const dayVisits = visits.filter((v) => v.date === date && v.status === 'active')
  return (
    <div className="timeline">
      <div className="tl-grid">
        <div className="tl-head">
          <div />
          <div className="tl-hours">
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i} style={{ left: pct(T0 + i * 60) }} className="num">
                {8 + i}:00
              </span>
            ))}
          </div>
        </div>
        {STAFF.map((s) => {
          const code = codes.find((c) => c.key === roster[s.id]?.[date])
          const mine = dayVisits.filter((v) => v.staffId === s.id)
          const ghosts = changes.filter(
            (c) => c.before.staffId === s.id && c.before.date === date && (!c.after || c.after.staffId !== s.id || c.after.date !== date),
          )
          return (
            <div className="tl-row" key={s.id}>
              <div className="tl-name">
                {s.name}
                <div className="sub" style={{ fontSize: 12 }}>
                  {code?.label ?? '—'}
                </div>
              </div>
              <div className="tl-lane">
                {code?.work && code.start != null && (
                  <div className="tl-shift" style={{ left: pct(code.start), width: `calc(${pct(code.end!)} - ${pct(code.start)})` }} />
                )}
                {ghosts.map((c) => (
                  <div
                    key={'g' + c.visitId}
                    className="tl-visit ghost"
                    style={{ left: pct(c.before.start), width: `calc(${pct(c.before.end)} - ${pct(c.before.start)})` }}
                    title="変更前"
                  >
                    <b>{clientName(c.clientId)}</b>
                    {fmt(c.before.start)}
                  </div>
                ))}
                {mine.map((v) => {
                  const c = chMap.get(v.id)
                  return (
                    <div
                      key={v.id}
                      className={`tl-visit ${c ? 'chg' : ''} ${v.kind === '訪問リハ' ? 'rehab' : ''}`}
                      style={{ left: pct(v.start), width: `calc(${pct(v.end)} - ${pct(v.start)})` }}
                      title={`${clientName(v.clientId)} ${fmt(v.start)}-${fmt(v.end)} ${v.kind}`}
                    >
                      <b>
                        {c ? '★' : ''}
                        {clientName(v.clientId)}
                      </b>
                      <span className="num">{fmt(v.start)}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
