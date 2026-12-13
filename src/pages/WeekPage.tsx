import { useState } from 'react'
import { DEMO_TODAY, STAFF, WEEK_START } from '../lib/demo'
import { addDays, dayNum, fmt, md, wd, weekdayIdx, weekStart } from '../lib/time'
import { BASE_ROSTER, setState, useStore, useVisits } from '../lib/store'
import { changedDates } from '../lib/changes'
import { Icon, Sheet, navigate, toast } from '../components/ui'

const FIRST_WEEK = weekStart('2026-12-01')
const LAST_WEEK = weekStart('2026-12-31')

export function WeekPage({ start }: { start?: string }) {
  const ws = start ?? WEEK_START
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i))
  const roster = useStore((s) => s.roster)
  const codes = useStore((s) => s.codes)
  const versions = useStore((s) => s.versions)
  const visits = useVisits()
  const chg = changedDates(versions)
  const [edit, setEdit] = useState<{ staffId: string; date: string } | null>(null)
  const inMonth = (d: string) => d.startsWith('2026-12')

  const codeOf = (sid: string, d: string) => codes.find((c) => c.key === roster[sid]?.[d])

  return (
    <div>
      <div className="page-title">
        <h1>週間予定</h1>
        <span className="sub">日付をタップでその日へ</span>
      </div>
      <div className="datenav">
        <button className="icon-btn" aria-label="前の週" disabled={ws <= FIRST_WEEK} onClick={() => navigate(`/week/${addDays(ws, -7)}`)}>
          <Icon.left />
        </button>
        <div className="label num">
          {md(days[0])}({wd(days[0])}) 〜 {md(days[6])}({wd(days[6])})
        </div>
        <button className="icon-btn" aria-label="次の週" disabled={ws >= LAST_WEEK} onClick={() => navigate(`/week/${addDays(ws, 7)}`)}>
          <Icon.right />
        </button>
      </div>
      {ws !== WEEK_START && (
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <button className="btn ghost" onClick={() => navigate('/week')}>
            今週に戻る
          </button>
        </div>
      )}

      <div className="week-wrap" style={{ marginTop: 12 }}>
        <table className="week">
          <thead>
            <tr>
              <th>職員</th>
              {days.map((d) => (
                <th key={d} className={`${weekdayIdx(d) === 6 ? 'sat' : ''} ${weekdayIdx(d) === 0 ? 'sun' : ''} ${chg.has(d) ? 'chgday' : ''}`}>
                  {inMonth(d) ? (
                    <button onClick={() => navigate(`/day/${d}`)}>
                      <span className="num" style={{ fontSize: 16 }}>{dayNum(d)}</span>
                      <br />
                      <span style={{ fontSize: 12 }}>{wd(d)}{d === DEMO_TODAY ? '・今日' : ''}</span>
                      {chg.has(d) && (
                        <>
                          <br />
                          <span className="chip solid" style={{ fontSize: 10.5, padding: '0 6px' }}>変更</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="sub">—</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {STAFF.map((s) => (
              <tr key={s.id}>
                <td>
                  <b>{s.name}</b>
                  <div className="sub" style={{ fontSize: 11.5 }}>
                    {s.role === '理学療法士' ? '理学療法士' : s.employment}
                  </div>
                </td>
                {days.map((d) => {
                  if (!inMonth(d)) return <td key={d} />
                  const c = codeOf(s.id, d)
                  const n = visits.filter((v) => v.staffId === s.id && v.date === d && v.status === 'active').length
                  const edited = roster[s.id]?.[d] !== BASE_ROSTER[s.id]?.[d]
                  return (
                    <td key={d} className={chg.has(d) ? 'chgday' : ''}>
                      <button
                        className={`cell ${c?.work ? '' : 'off'} ${edited ? 'edited' : ''}`}
                        onClick={() => setEdit({ staffId: s.id, date: d })}
                        aria-label={`${s.name} ${md(d)} ${c?.label ?? '未設定'}`}
                      >
                        <b>{c?.label ?? '？'}</b>
                        {c?.work && n > 0 && <small>{n}件</small>}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr className="count-row">
              <td>出勤人数</td>
              {days.map((d) => {
                if (!inMonth(d)) return <td key={d} />
                const n = STAFF.filter((s) => codeOf(s.id, d)?.work).length
                const low = weekdayIdx(d) >= 1 && weekdayIdx(d) <= 5 ? n < 5 : n < 1
                return (
                  <td key={d} className={low ? 'low' : ''}>
                    {n}
                    {low && <div style={{ fontSize: 10.5 }}>少なめ</div>}
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="sub" style={{ marginTop: 10 }}>
        マスをタップすると勤務を手直しできます（ピンク枠＝取込後に手直しした所）。休み・有休は薄い色、出勤が少ない日は黄色です。
      </p>

      {edit && (
        <Sheet title={`${STAFF.find((s) => s.id === edit.staffId)?.name}　${md(edit.date)}(${wd(edit.date)})`} onClose={() => setEdit(null)}>
          <div className="pills">
            {codes.map((c) => (
              <button
                key={c.key}
                className={`pill ${roster[edit.staffId]?.[edit.date] === c.key ? 'on' : ''}`}
                onClick={() => {
                  setState((st) => ({
                    ...st,
                    roster: { ...st.roster, [edit.staffId]: { ...st.roster[edit.staffId], [edit.date]: c.key } },
                  }))
                  toast(`${c.label}に変更しました`)
                  setEdit(null)
                }}
              >
                {c.label}
                {c.start != null && <span style={{ fontWeight: 500, fontSize: 12 }}> {fmt(c.start)}–{fmt(c.end!)}</span>}
              </button>
            ))}
          </div>
          <button className="btn block" style={{ marginTop: 16 }} onClick={() => navigate(`/day/${edit.date}`)}>
            この日のシフトを見る
          </button>
        </Sheet>
      )}
    </div>
  )
}
