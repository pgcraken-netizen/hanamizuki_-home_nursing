import type { ReactElement } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Disturbance, DisturbanceType, Reason } from '../lib/types'
import { CLIENTS, DEMO_TODAY, STAFF, WEEK_DAYS, clientName, staffName } from '../lib/demo'
import { fmt, mdw, toMin } from '../lib/time'
import { SAMPLE_UTTERANCES, parseUtterance } from '../lib/voice'
import { checkInput, generatePlans, visitOrder } from '../lib/engine'
import { currentVisits, getState, setState, useVisits } from '../lib/store'
import { Icon, navigate } from '../components/ui'

const TYPES: { key: DisturbanceType; label: string; ex: string; icon: () => ReactElement }[] = [
  { key: 'staff_absent', label: '職員が休み', ex: '体調不良で終日休み', icon: Icon.sick },
  { key: 'staff_partial', label: '職員が一部不在', ex: '14時に上がる など', icon: Icon.half },
  { key: 'client_cancel', label: '利用者キャンセル', ex: '本日キャンセル', icon: Icon.cancel },
  { key: 'client_time', label: '利用者の時間変更', ex: '13時→15時 希望', icon: Icon.clock },
  { key: 'client_date', label: '利用者の日にち変更', ex: '水曜→木曜 希望', icon: Icon.calendar },
]
const REASONS: Reason[] = ['体調不良', '家庭の事情', '利用者都合', '入院', 'その他']
const TIMES = Array.from({ length: 23 }, (_, i) => 8 * 60 + i * 30) // 8:00〜19:00

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null

export function InputPage({ initialDate }: { initialDate?: string }) {
  const visits = useVisits()
  const [d, setD] = useState<Partial<Disturbance>>({ date: initialDate && WEEK_DAYS.includes(initialDate) ? initialDate : DEMO_TODAY, reason: '体調不良' })
  const [text, setText] = useState('')
  const [rec, setRec] = useState(false)
  const [found, setFound] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [via, setVia] = useState<'voice' | 'manual'>('manual')
  const recRef = useRef<{ stop: () => void } | null>(null)
  const formRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => recRef.current?.stop(), [])

  const applyText = (t: string) => {
    setText(t)
    const r = parseUtterance(t)
    setFound(r.found)
    setVia('voice')
    setErr(null)
    if (r.d.type) {
      setD((prev) => ({ reason: prev.reason, ...r.d }))
      setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    }
  }

  const startRec = () => {
    if (!SR) {
      setErr('この端末・ブラウザでは音声入力が使えません。下のサンプル発話か、ボタンで入力してください。')
      return
    }
    if (rec) {
      recRef.current?.stop()
      return
    }
    const r = new SR()
    r.lang = 'ja-JP'
    r.interimResults = true
    r.maxAlternatives = 1
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onresult = (e: any) => {
      const t = Array.from(e.results as ArrayLike<{ 0: { transcript: string } }>)
        .map((x) => x[0].transcript)
        .join('')
      setText(t)
      if (e.results[e.results.length - 1].isFinal) applyText(t)
    }
    r.onerror = () => {
      setErr('音声がうまく聞き取れませんでした。もう一度か、ボタンで入力してください。')
      setRec(false)
    }
    r.onend = () => setRec(false)
    recRef.current = r
    setText('')
    setRec(true)
    r.start()
  }

  const set = (patch: Partial<Disturbance>) => {
    setErr(null)
    setD((p) => ({ ...p, ...patch }))
  }
  const chooseType = (t: DisturbanceType) => {
    setVia('manual')
    setD((p) => ({
      type: t,
      date: p.date ?? DEMO_TODAY,
      reason: t.startsWith('client') ? '利用者都合' : p.reason && p.reason !== '利用者都合' ? p.reason : '体調不良',
      range: t === 'staff_absent' ? '終日' : undefined,
      leaveAt: t === 'staff_partial' ? toMin('14:00') : undefined,
    }))
  }

  const dayVisitsOfClient = d.clientId ? visits.filter((v) => v.clientId === d.clientId && v.date === d.date && v.status === 'active').sort(visitOrder) : []
  const clientsToday = CLIENTS.filter((c) => visits.some((v) => v.clientId === c.id && v.date === d.date && v.status === 'active'))

  const ready =
    !!d.type &&
    !!d.date &&
    !!d.reason &&
    (d.type.startsWith('staff') ? !!d.staffId : !!d.clientId) &&
    (d.type !== 'client_time' || d.newStart != null) &&
    (d.type !== 'client_date' || !!d.newDate)

  const submit = () => {
    const dist = { ...d, input: via } as Disturbance
    const st = getState()
    const input = { visits: currentVisits(st), roster: st.roster, codes: st.codes, d: dist, excluded: [], locked: [] }
    const e = checkInput(input)
    if (e) {
      setErr(e)
      return
    }
    const plans = generatePlans(input, 0, new Set())
    setState((s) => ({ ...s, work: { d: dist, attempt: 0, seen: plans.map((p) => p.signature), excluded: [], locked: [], plans, selected: 'A' } }))
    navigate('/plans')
  }

  return (
    <div>
      <div className="page-title">
        <h1>外乱を入力</h1>
        <span className="sub">電話の内容をそのまま</span>
      </div>

      <div className="card" style={{ textAlign: 'center' }}>
        <button className={`mic ${rec ? 'rec' : ''}`} onClick={startRec} aria-label={rec ? '音声入力を止める' : '話して入力'}>
          <Icon.mic />
        </button>
        <div style={{ fontWeight: 700, color: 'var(--brand-primary)' }}>{rec ? '聞いています…（もう一度押すと止まります）' : '押して話す'}</div>
        <div className="transcript" style={{ marginTop: 10, textAlign: 'left' }} aria-live="polite">
          {text ? `「${text}」` : <span className="sub">例：「職員Bさん、熱で今日休みです」</span>}
        </div>
        <div style={{ textAlign: 'left', marginTop: 12 }}>
          <div className="sub" style={{ marginBottom: 6 }}>
            サンプル発話（タップで入力）
          </div>
          <div className="stack" style={{ display: 'grid', gap: 6 }}>
            {SAMPLE_UTTERANCES.map((u) => (
              <button key={u} className="sample" onClick={() => applyText(u)}>
                🎤 {u}
              </button>
            ))}
          </div>
        </div>
        <p className="sub" style={{ fontSize: 12, margin: '10px 0 0' }}>音声は文字にした後、保存しません。</p>
      </div>

      <h2>
        {via === 'voice' && d.type ? '読み取り結果（違えばタップで直す）' : 'ボタンで入力'}
      </h2>
      {found.length > 0 && via === 'voice' && !d.type && (
        <div className="notice warn" style={{ marginBottom: 10 }}>
          <Icon.alert />
          {found.join(' ')}
        </div>
      )}
      <div className="card" ref={formRef}>
        <div className="type-grid">
          {TYPES.map((t) => (
            <button key={t.key} className={`type-btn ${d.type === t.key ? 'on' : ''}`} onClick={() => chooseType(t.key)} style={t.key === 'client_date' ? { gridColumn: 'span 2' } : undefined}>
              <t.icon />
              {t.label}
              <span className="sub" style={{ fontSize: 11.5, fontWeight: 500 }}>
                {t.ex}
              </span>
            </button>
          ))}
        </div>

        {d.type && (
          <div style={{ marginTop: 16 }}>
            <div className="field">
              <label>日付</label>
              <select value={d.date} onChange={(e) => set({ date: e.target.value, visitId: undefined })}>
                {WEEK_DAYS.map((x) => (
                  <option key={x} value={x}>
                    {mdw(x)}
                    {x === DEMO_TODAY ? '（今日）' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>対象</label>
              {d.type.startsWith('staff') ? (
                <select value={d.staffId ?? ''} onChange={(e) => set({ staffId: e.target.value })}>
                  <option value="">職員を選ぶ</option>
                  {STAFF.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}（{s.role}）
                    </option>
                  ))}
                </select>
              ) : (
                <select value={d.clientId ?? ''} onChange={(e) => set({ clientId: e.target.value, visitId: undefined })}>
                  <option value="">利用者を選ぶ</option>
                  {clientsToday.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {d.type.startsWith('client') && dayVisitsOfClient.length > 1 && (
              <div className="field">
                <label>訪問</label>
                <select value={d.visitId ?? dayVisitsOfClient[0].id} onChange={(e) => set({ visitId: e.target.value })}>
                  {dayVisitsOfClient.map((v) => (
                    <option key={v.id} value={v.id}>
                      {fmt(v.start)} {staffName(v.staffId)}（{v.kind}）
                    </option>
                  ))}
                </select>
              </div>
            )}
            {d.type.startsWith('client') && dayVisitsOfClient.length === 1 && (
              <div className="field">
                <label>訪問</label>
                <div className="num">
                  {fmt(dayVisitsOfClient[0].start)}〜 {staffName(dayVisitsOfClient[0].staffId)}
                </div>
              </div>
            )}
            {d.type === 'staff_absent' && (
              <div className="field">
                <label>範囲</label>
                <div className="pills">
                  {(['終日', '午前', '午後'] as const).map((r) => (
                    <button key={r} className={`pill ${d.range === r ? 'on' : ''}`} onClick={() => set({ range: r })}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {d.type === 'staff_partial' && (
              <>
                <div className="field">
                  <label>不在</label>
                  <div className="pills">
                    <button className={`pill ${d.leaveAt != null ? 'on' : ''}`} onClick={() => set({ leaveAt: d.arriveAt ?? toMin('14:00'), arriveAt: undefined })}>
                      早く上がる
                    </button>
                    <button className={`pill ${d.arriveAt != null ? 'on' : ''}`} onClick={() => set({ arriveAt: d.leaveAt ?? toMin('11:00'), leaveAt: undefined })}>
                      遅れて出勤
                    </button>
                  </div>
                </div>
                <div className="field">
                  <label>時刻</label>
                  <select
                    value={d.leaveAt ?? d.arriveAt ?? ''}
                    onChange={(e) => (d.arriveAt != null ? set({ arriveAt: Number(e.target.value) }) : set({ leaveAt: Number(e.target.value) }))}
                  >
                    {TIMES.map((t) => (
                      <option key={t} value={t}>
                        {fmt(t)}
                        {d.arriveAt != null ? ' から出勤' : ' に上がる'}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            {d.type === 'client_time' && (
              <div className="field">
                <label>新時刻</label>
                <select value={d.newStart ?? ''} onChange={(e) => set({ newStart: Number(e.target.value) })}>
                  <option value="">希望の時刻</option>
                  {TIMES.map((t) => (
                    <option key={t} value={t}>
                      {fmt(t)} から
                    </option>
                  ))}
                </select>
              </div>
            )}
            {d.type === 'client_date' && (
              <div className="field">
                <label>新しい日</label>
                <select value={d.newDate ?? ''} onChange={(e) => set({ newDate: e.target.value })}>
                  <option value="">希望の日</option>
                  {WEEK_DAYS.filter((x) => x !== d.date).map((x) => (
                    <option key={x} value={x}>
                      {mdw(x)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field" style={{ alignItems: 'start' }}>
              <label style={{ paddingTop: 8 }}>理由</label>
              <div>
                <div className="pills">
                  {REASONS.map((r) => (
                    <button key={r} className={`pill ${d.reason === r ? 'on' : ''}`} onClick={() => set({ reason: r })}>
                      {r}
                    </button>
                  ))}
                </div>
                <div className="sub" style={{ fontSize: 12, marginTop: 4 }}>
                  LINE文に使います。病名などの詳細は入れません。
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {err && (
        <div className="notice warn" style={{ marginTop: 12 }}>
          <Icon.alert />
          {err}
        </div>
      )}

      <div className="sticky-actions">
        <button className="btn primary big block" disabled={!ready} onClick={submit}>
          変更案を出す
        </button>
        {d.type && ready && (
          <div className="sub" style={{ textAlign: 'center', fontSize: 13, marginTop: 4 }}>
            {d.type.startsWith('staff') ? staffName(d.staffId) : clientName(d.clientId)}・{mdw(d.date!)}・{TYPES.find((t) => t.key === d.type)?.label}
          </div>
        )}
      </div>
    </div>
  )
}
