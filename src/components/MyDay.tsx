import { STAFF } from '../lib/demo'
import { fmt, mdw } from '../lib/time'
import type { Version } from '../lib/types'
import { setState, useStore, useVisits } from '../lib/store'
import { changesForDate } from '../lib/changes'
import { reasonSentence } from '../lib/line'
import { DayList } from './DayView'
import { ChangeItem } from './ChangeItem'
import { Icon, toast } from './ui'

export function MyDay({ staffId, date, ackVersion }: { staffId: string; date: string; ackVersion?: Version | null }) {
  const visits = useVisits()
  const versions = useStore((s) => s.versions)
  const roster = useStore((s) => s.roster)
  const codes = useStore((s) => s.codes)
  const acks = useStore((s) => s.acks)
  const s = STAFF.find((x) => x.id === staffId)!
  const code = codes.find((c) => c.key === roster[staffId]?.[date])
  const { latest, changes } = changesForDate(versions, date)
  const mine = changes.filter((c) => c.before.staffId === staffId || c.after?.staffId === staffId)
  const ackV = ackVersion ?? latest
  const acked = ackV ? (acks[ackV.id] ?? []).includes(staffId) : false

  return (
    <div className="phone">
      <div className="me-head">
        <div style={{ fontSize: 14, opacity: 0.9 }}>{mdw(date)}</div>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{s.name} さん</div>
        <div className="shift num">
          {code?.work && code.start != null ? `今日の勤務 ${fmt(code.start)}–${fmt(code.end!)}` : 'お休みです'}
        </div>
      </div>

      {mine.length > 0 && latest && (
        <div className="card" style={{ marginTop: 12, border: '2px solid var(--brand-pink)' }}>
          <div className="row" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
            <Icon.alert />
            予定が変更されました（第{latest.no}版）
          </div>
          <div className="sub" style={{ fontSize: 14 }}>{reasonSentence(latest.disturbance)}、次のとおり変わりました。</div>
          <ul className="change-list">
            {mine.map((c) => (
              <ChangeItem key={c.visitId} c={c} />
            ))}
          </ul>
          {ackV && (
            <button
              className={`btn ${acked ? '' : 'primary'} big block`}
              style={{ marginTop: 10 }}
              disabled={acked}
              onClick={() => {
                setState((st) => ({ ...st, acks: { ...st.acks, [ackV.id]: [...(st.acks[ackV.id] ?? []), staffId] } }))
                toast('確認しました。ありがとうございます')
              }}
            >
              <Icon.check />
              {acked ? '確認済みです' : '確認しました'}
            </button>
          )}
        </div>
      )}

      <h2>今日の予定</h2>
      <DayList date={date} visits={visits} changes={changes} staffFilter={[staffId]} />
    </div>
  )
}
