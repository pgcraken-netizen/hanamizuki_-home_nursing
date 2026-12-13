import { useState } from 'react'
import { DEMO_TODAY, MONTH_DAYS, STAFF, WEEK_DAYS } from '../lib/demo'
import { addDays, mdw } from '../lib/time'
import { useStore, useVisits } from '../lib/store'
import { changesForDate } from '../lib/changes'
import { reasonSentence } from '../lib/line'
import { DayList, Timeline } from '../components/DayView'
import { Icon, navigate } from '../components/ui'

export function DayPage({ date }: { date: string }) {
  const visits = useVisits()
  const versions = useStore((s) => s.versions)
  const roster = useStore((s) => s.roster)
  const codes = useStore((s) => s.codes)
  const draft = useStore((s) => s.draft)
  const [only, setOnly] = useState(false)
  const [view, setView] = useState<'list' | 'timeline'>(() => (window.innerWidth >= 960 ? 'timeline' : 'list'))
  const { latest, changes } = changesForDate(versions, date)
  const working = STAFF.filter((s) => codes.find((c) => c.key === roster[s.id]?.[date])?.work).length
  const count = visits.filter((v) => v.date === date && v.status === 'active').length
  const hasVisits = WEEK_DAYS.includes(date)
  const idx = MONTH_DAYS.indexOf(date)
  const isToday = date === DEMO_TODAY

  return (
    <div>
      <div className="datenav">
        <button className="icon-btn" aria-label="前の日" disabled={idx <= 0} onClick={() => navigate(`/day/${addDays(date, -1)}`)}>
          <Icon.left />
        </button>
        <div className="label num">
          {mdw(date)}
          {isToday && <span className="chip" style={{ marginLeft: 8, verticalAlign: 'middle' }}>今日</span>}
        </div>
        <button className="icon-btn" aria-label="次の日" disabled={idx >= MONTH_DAYS.length - 1} onClick={() => navigate(`/day/${addDays(date, 1)}`)}>
          <Icon.right />
        </button>
      </div>

      {draft && (
        <div className="notice warn" style={{ marginTop: 12 }}>
          <Icon.alert />
          <div className="grow">
            決定済みでまだ公開していない変更があります。
            <div>
              <button className="btn primary" style={{ marginTop: 6 }} onClick={() => navigate('/publish')}>
                公開・LINE連絡へ
              </button>
            </div>
          </div>
        </div>
      )}

      {latest && changes.length > 0 && (
        <div className="notice pink" style={{ marginTop: 12 }}>
          <Icon.flower />
          <div className="grow">
            <b>この日はシフトが変わりました（第{latest.no}版）</b>
            <div style={{ fontSize: 14 }}>{reasonSentence(latest.disturbance)}、変更{changes.length}件。ピンクの枠が変わった所です。</div>
            <button className="btn" style={{ marginTop: 8, minHeight: 40 }} onClick={() => navigate(`/publish?ver=${latest.id}`)}>
              <Icon.send />
              LINE連絡文を見る
            </button>
          </div>
        </div>
      )}

      <div className="hero" style={{ marginTop: 12 }}>
        <div className="row" style={{ gap: 18 }}>
          <div>
            <div className="sub">出勤</div>
            <div className="hero-num num">{working}<span style={{ fontSize: 15 }}> 名</span></div>
          </div>
          <div>
            <div className="sub">訪問</div>
            <div className="hero-num num">{hasVisits ? count : '—'}<span style={{ fontSize: 15 }}> 件</span></div>
          </div>
        </div>
        {hasVisits && (
          <button className="btn primary big block" style={{ marginTop: 12 }} onClick={() => navigate(`/input?date=${date}`)}>
            <Icon.mic />
            電話が来たら｜外乱を入力
          </button>
        )}
      </div>

      {hasVisits ? (
        <>
          <div className="row wrap" style={{ margin: '16px 0 10px', justifyContent: 'space-between' }}>
            <div className="seg">
              <button className={!only ? 'on' : ''} onClick={() => setOnly(false)}>全員</button>
              <button className={only ? 'on' : ''} onClick={() => setOnly(true)}>変更のみ</button>
            </div>
            <div className="seg desk-only">
              <button className={view === 'timeline' ? 'on' : ''} onClick={() => setView('timeline')}>タイムライン</button>
              <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>リスト</button>
            </div>
          </div>
          {view === 'timeline' && window.innerWidth >= 960 && !only ? (
            <Timeline date={date} visits={visits} changes={changes} />
          ) : (
            <DayList date={date} visits={visits} changes={changes} onlyChanged={only} />
          )}
        </>
      ) : (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="empty">
            このデモでは訪問予定は対象週（12/14〜12/20）だけ入っています。
            <br />
            <button className="btn" style={{ marginTop: 10 }} onClick={() => navigate(`/day/${DEMO_TODAY}`)}>
              今日（12/16）を見る
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
