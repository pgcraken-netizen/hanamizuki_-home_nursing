import { useEffect, useState } from 'react'
import { STAFF } from '../lib/demo'
import { fromCompact, mdw } from '../lib/time'
import { getState, packVersions, setState, unpackVersions, useStore, useVisits } from '../lib/store'
import { changesForDate } from '../lib/changes'
import { reasonSentence } from '../lib/line'
import { DayList } from '../components/DayView'
import { MyDay } from '../components/MyDay'
import { Icon } from '../components/ui'

export function LinkPage({ ymd, search }: { ymd: string; search: string }) {
  const date = fromCompact(ymd)
  const params = new URLSearchParams(search)
  const k = params.get('k')
  const [sid, setSid] = useState<string | null>(params.get('s'))
  const [bad, setBad] = useState(false)
  const versions = useStore((s) => s.versions)
  const visits = useVisits()

  useEffect(() => {
    if (!k) return
    const decoded = unpackVersions(k)
    if (!decoded) {
      setBad(true)
      return
    }
    const local = getState().versions
    // この端末に同じ（またはより新しい）公開版があればそのまま使う
    if (local.length >= decoded.length && packVersions(local.slice(0, decoded.length)) === k) return
    setState((s) => ({ ...s, versions: decoded }))
  }, [k])

  if (!date) return <div className="card empty">リンクが正しくありません。</div>
  const { latest, changes } = changesForDate(versions, date)
  const ver = latest

  return (
    <div>
      <div className="hero">
        <div className="sub">花みずき＋ シフト更新</div>
        <div className="hero-num">{mdw(date)} の変更点</div>
        {ver ? (
          <div style={{ fontSize: 14.5 }}>
            第{ver.no}版・{reasonSentence(ver.disturbance)}、予定が変わりました。
          </div>
        ) : (
          <div className="sub">この日の変更はありません。</div>
        )}
      </div>
      {bad && (
        <div className="notice warn" style={{ marginTop: 10 }}>
          <Icon.alert />
          リンクの情報を読み取れませんでした。管理者に確認してください。
        </div>
      )}
      <div className="card" style={{ marginTop: 12 }}>
        <div className="sub" style={{ marginBottom: 6 }}>見る人（本番ではログインした職員の予定だけが表示されます）</div>
        <div className="pills">
          <button className={`pill ${!sid ? 'on' : ''}`} onClick={() => setSid(null)}>
            全員の変更点
          </button>
          {STAFF.map((s) => (
            <button key={s.id} className={`pill ${sid === s.id ? 'on' : ''}`} onClick={() => setSid(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        {sid ? (
          <MyDay staffId={sid} date={date} ackVersion={ver} />
        ) : changes.length ? (
          <DayList date={date} visits={visits} changes={changes} onlyChanged />
        ) : (
          <div className="card empty">変更はありません。</div>
        )}
      </div>
    </div>
  )
}
