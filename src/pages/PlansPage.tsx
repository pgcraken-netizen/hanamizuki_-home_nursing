import { useState } from 'react'
import type { Disturbance } from '../lib/types'
import { STAFF, clientName, staffName } from '../lib/demo'
import { fmt, mdw, md } from '../lib/time'
import { generatePlans, planStats } from '../lib/engine'
import { currentVisits, getState, setState, useStore, useVisits } from '../lib/store'
import { DayList } from '../components/DayView'
import { ChangeItem } from '../components/ChangeItem'
import { Icon, Sheet, navigate, toast } from '../components/ui'

export function describe(d: Disturbance): string {
  const who = d.staffId ? staffName(d.staffId) : clientName(d.clientId)
  switch (d.type) {
    case 'staff_absent':
      return `${who} ${md(d.date)} ${d.range ?? '終日'}休み`
    case 'staff_partial':
      return d.leaveAt != null ? `${who} ${md(d.date)} ${fmt(d.leaveAt)}に上がる` : `${who} ${md(d.date)} ${fmt(d.arriveAt!)}から出勤`
    case 'client_cancel':
      return `${who} ${md(d.date)} キャンセル`
    case 'client_time':
      return `${who} ${md(d.date)} ${fmt(d.newStart!)}に変更希望`
    case 'client_date':
      return `${who} ${md(d.date)}→${md(d.newDate!)}に変更希望`
  }
}

export function PlansPage() {
  const work = useStore((s) => s.work)
  const visits = useVisits()
  const [detail, setDetail] = useState<'A' | 'B' | 'C' | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [showCond, setShowCond] = useState(false)

  if (!work) {
    return (
      <div className="card">
        <div className="empty">
          まだ外乱が入力されていません。
          <br />
          <button className="btn primary" style={{ marginTop: 10 }} onClick={() => navigate('/input')}>
            外乱を入力する
          </button>
        </div>
      </div>
    )
  }
  const plans = work.plans
  const sel = plans.find((p) => p.key === work.selected) ?? null
  const affectedVisitIds = new Set(plans.flatMap((p) => p.changes.map((c) => c.visitId)))
  const affectedCount = Math.max(0, ...plans.map((p) => p.changes.length))

  const redo = (patch?: { excluded?: string[]; locked?: string[] }) => {
    const st = getState()
    const w = st.work!
    const excluded = patch?.excluded ?? w.excluded
    const locked = patch?.locked ?? w.locked
    const condChanged = !!patch
    const attempt = condChanged ? 0 : w.attempt + 1
    const seen = new Set(condChanged ? [] : w.seen)
    const next = generatePlans({ visits: currentVisits(st), roster: st.roster, codes: st.codes, d: w.d, excluded, locked }, attempt, seen)
    setState((s) => ({
      ...s,
      work: { ...w, attempt, excluded, locked, plans: next, seen: [...seen, ...next.map((p) => p.signature)], selected: 'A' },
    }))
    toast(condChanged ? '条件を変えて作り直しました' : '別の3案を出しました')
  }

  const decide = () => {
    if (!sel) return
    setState((s) => ({ ...s, draft: { disturbance: work.d, plan: sel }, work: null }))
    setConfirm(false)
    navigate('/publish')
  }

  const toggle = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id])
  const detailPlan = plans.find((p) => p.key === detail)

  return (
    <div>
      <div className="page-title">
        <h1>変更案</h1>
        <button className="btn ghost" onClick={() => navigate('/input')}>
          入力に戻る
        </button>
      </div>
      <div className="notice pink">
        <Icon.flower />
        <div>
          <b>{describe(work.d)}</b>
          <div style={{ fontSize: 14 }}>
            影響する訪問 {affectedCount}件・理由：{work.d.reason}
            {work.attempt > 0 && `・やり直し${work.attempt}回目`}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        {plans.map((p) => {
          const st = planStats(p, visits)
          return (
            <div
              key={p.key + p.signature}
              className={`plan ${work.selected === p.key ? 'on' : ''}`}
              onClick={() => setState((s) => ({ ...s, work: s.work && { ...s.work, selected: p.key } }))}
              role="radio"
              aria-checked={work.selected === p.key}
              tabIndex={0}
            >
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="badge">{p.key}</div>
                <div className="grow">
                  <div className="plan-title">
                    案{p.key}　{p.title}
                  </div>
                  <div className="sub" style={{ fontSize: 13.5 }}>{p.concept}</div>
                </div>
                {work.selected === p.key && (
                  <span className="chip solid">
                    <Icon.check />
                    選択中
                  </span>
                )}
              </div>
              <div className="stats">
                <div className="stat">
                  <b>{st.changed}</b>
                  <span>変わる訪問</span>
                </div>
                <div className={`stat ${st.timeChanged ? 'hot' : ''}`}>
                  <b>{st.timeChanged}</b>
                  <span>時間変更</span>
                </div>
                <div className={`stat ${st.postponed ? 'hot' : ''}`}>
                  <b>{st.postponed}</b>
                  <span>別日へ振替</span>
                </div>
              </div>
              {st.loads.length > 0 && (
                <div className="row wrap" style={{ marginTop: 8, gap: 6 }}>
                  {st.loads.map((l) => (
                    <span key={l.staffId + l.date} className={`chip ${l.after > l.before ? '' : 'gray'}`}>
                      {staffName(l.staffId)}
                      {l.date !== work.d.date ? `(${md(l.date)})` : ''} {l.before}→{l.after}件
                    </span>
                  ))}
                </div>
              )}
              {p.warnings.map((w) => (
                <div key={w} className="notice warn" style={{ marginTop: 8, fontSize: 13.5 }}>
                  <Icon.alert />
                  {w}
                </div>
              ))}
              {p.note && <div className="sub" style={{ fontSize: 13, marginTop: 6 }}>※ {p.note}</div>}
              <div className="row" style={{ marginTop: 10, justifyContent: 'flex-end' }}>
                <button
                  className="btn ghost"
                  style={{ minHeight: 40 }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setDetail(p.key)
                  }}
                >
                  詳細を見る
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="notice info" style={{ marginTop: 12, fontSize: 13.5 }}>
        <Icon.check />
        勤務時間外・訪問の重なり・職種違い・休憩が取れない割り当ては案に含めていません。看護上の判断と利用者さんへの連絡は管理者が行ってください。
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <details open={showCond} onToggle={(e) => setShowCond((e.target as HTMLDetailsElement).open)}>
          <summary>条件を変えてやり直す（外す職員・動かさない訪問）</summary>
          <div className="sub" style={{ margin: '4px 0 6px' }}>この職員は外す</div>
          <div className="pills">
            {STAFF.filter((s) => s.id !== work.d.staffId).map((s) => (
              <button key={s.id} className={`pill ${work.excluded.includes(s.id) ? 'on' : ''}`} onClick={() => redo({ excluded: toggle(work.excluded, s.id) })}>
                {work.excluded.includes(s.id) ? '✕ ' : ''}
                {s.name}
              </button>
            ))}
          </div>
          <div className="sub" style={{ margin: '12px 0 6px' }}>この訪問は動かさない（時間・日を変えない）</div>
          {visits
            .filter((v) => affectedVisitIds.has(v.id))
            .sort((a, b) => a.start - b.start)
            .map((v) => (
              <label key={v.id} className="check">
                <input type="checkbox" checked={work.locked.includes(v.id)} onChange={() => redo({ locked: toggle(work.locked, v.id) })} />
                <span className="num">
                  {fmt(v.start)} {clientName(v.clientId)}（{staffName(v.staffId)}）
                </span>
              </label>
            ))}
        </details>
      </div>

      <div className="sticky-actions">
        <div className="row">
          <button className="btn" onClick={() => redo()} style={{ flex: '0 0 auto' }}>
            <Icon.refresh />
            やり直し
          </button>
          <button className="btn primary big grow" disabled={!sel} onClick={() => setConfirm(true)}>
            案{work.selected}で決定
          </button>
        </div>
      </div>

      {detailPlan && (
        <Sheet title={`案${detailPlan.key} ${detailPlan.title}の詳細`} onClose={() => setDetail(null)}>
          <ul className="change-list">
            {detailPlan.changes.map((c) => (
              <ChangeItem key={c.visitId} c={c} />
            ))}
          </ul>
          <h2 style={{ marginTop: 18 }}>適用後の{mdw(work.d.date)}（変わる所だけ）</h2>
          <DayList
            date={work.d.date}
            visits={visits.map((v) => {
              const c = detailPlan.changes.find((x) => x.visitId === v.id)
              if (!c) return v
              return c.after ? { ...v, ...c.after } : { ...v, status: 'cancelled' as const }
            })}
            changes={detailPlan.changes}
            onlyChanged
          />
          <button
            className="btn primary block big"
            style={{ marginTop: 14 }}
            onClick={() => {
              setState((s) => ({ ...s, work: s.work && { ...s.work, selected: detailPlan.key } }))
              setDetail(null)
            }}
          >
            この案を選ぶ
          </button>
        </Sheet>
      )}

      {confirm && sel && (
        <Sheet title="この案で決定しますか？" onClose={() => setConfirm(false)}>
          <p style={{ marginTop: 0 }}>
            案{sel.key}「{sel.title}」で <b>{sel.changes.length}件</b> の訪問が変わります。
            <br />
            決定すると下書きとして保存されます。職員への公開は次の画面で行います。
          </p>
          <ul className="change-list">
            {sel.changes.map((c) => (
              <ChangeItem key={c.visitId} c={c} />
            ))}
          </ul>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn ghost grow" onClick={() => setConfirm(false)}>
              戻る
            </button>
            <button className="btn primary big grow" onClick={decide}>
              決定する
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
