import { useState } from 'react'
import { DEMO_TODAY, STAFF, WEEK_DAYS } from '../lib/demo'
import { mdw } from '../lib/time'
import { MyDay } from '../components/MyDay'

export function MePage() {
  const [sid, setSid] = useState('s1')
  const [date, setDate] = useState(DEMO_TODAY)
  return (
    <div>
      <div className="page-title">
        <h1>職員の画面</h1>
        <span className="sub">職員のスマホで見える画面</span>
      </div>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="sub" style={{ marginBottom: 6 }}>デモ用：だれとして見るか</div>
        <div className="pills">
          {STAFF.map((s) => (
            <button key={s.id} className={`pill ${sid === s.id ? 'on' : ''}`} onClick={() => setSid(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        <select style={{ marginTop: 10 }} value={date} onChange={(e) => setDate(e.target.value)} aria-label="日付">
          {WEEK_DAYS.map((d) => (
            <option key={d} value={d}>
              {mdw(d)}
              {d === DEMO_TODAY ? '（今日）' : ''}
            </option>
          ))}
        </select>
      </div>
      <MyDay staffId={sid} date={date} />
    </div>
  )
}
