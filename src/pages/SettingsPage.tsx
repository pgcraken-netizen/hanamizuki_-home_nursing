import { STAFF } from '../lib/demo'
import { fmt, mdw, toMin } from '../lib/time'
import { resetDemo, setState, useStore } from '../lib/store'
import { Icon, navigate, toast } from '../components/ui'
import { describe } from './PlansPage'

export function SettingsPage() {
  const codes = useStore((s) => s.codes)
  return (
    <div>
      <div className="page-title">
        <h1>設定</h1>
      </div>
      <h2>職員一覧</h2>
      <div className="card">
        {STAFF.map((s) => (
          <div key={s.id} className="row" style={{ minHeight: 44, borderBottom: '1px dashed var(--border)' }}>
            <b className="grow">{s.name}</b>
            <span className={`chip ${s.role === '理学療法士' ? 'info' : ''}`}>{s.role}</span>
            <span className="chip gray">{s.employment}</span>
          </div>
        ))}
        <div className="sub" style={{ fontSize: 12.5, marginTop: 8 }}>デモはすべて架空の職員です。</div>
      </div>

      <h2>シフト記号の対応表</h2>
      <div className="card">
        <div className="sub" style={{ fontSize: 13.5, marginBottom: 8 }}>
          Excelの記号（カンマ区切り）と時間。一度決めれば翌月から自動で読み取ります。
        </div>
        {codes.map((c, i) => (
          <div key={c.key} style={{ padding: '10px 0', borderTop: i ? '1px dashed var(--border)' : 0 }}>
            <div className="row">
              <b style={{ width: 52 }}>{c.label}</b>
              <input
                type="text"
                aria-label={`${c.label}の記号`}
                value={c.symbols.join(',')}
                onChange={(e) =>
                  setState((s) => ({
                    ...s,
                    codes: s.codes.map((x) => (x.key === c.key ? { ...x, symbols: e.target.value.split(/[,、]/).map((t) => t.trim()).filter(Boolean) } : x)),
                  }))
                }
              />
            </div>
            {c.work && c.start != null && (
              <div className="row" style={{ marginTop: 6, paddingLeft: 12 }}>
                <input
                  type="time"
                  aria-label={`${c.label}の開始`}
                  value={fmt(c.start)}
                  onChange={(e) => setState((s) => ({ ...s, codes: s.codes.map((x) => (x.key === c.key ? { ...x, start: toMin(e.target.value) } : x)) }))}
                />
                <span>〜</span>
                <input
                  type="time"
                  aria-label={`${c.label}の終了`}
                  value={fmt(c.end!)}
                  onChange={(e) => setState((s) => ({ ...s, codes: s.codes.map((x) => (x.key === c.key ? { ...x, end: toMin(e.target.value) } : x)) }))}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <HistoryBlock />

      <h2>デモ</h2>
      <div className="card">
        <button
          className="btn block"
          onClick={() => {
            resetDemo()
            toast('デモを最初の状態に戻しました')
            navigate('/')
          }}
        >
          <Icon.refresh />
          デモを最初の状態に戻す
        </button>
        <div className="sub" style={{ fontSize: 12.5, marginTop: 8 }}>
          入力・公開した内容はこの端末のブラウザ内だけに保存されます。
        </div>
      </div>
    </div>
  )
}

export function HistoryBlock() {
  const versions = useStore((s) => s.versions)
  return (
    <>
      <h2>変更の履歴</h2>
      <div className="card">
        {versions.length === 0 && <div className="empty">まだ公開した変更はありません。</div>}
        {[...versions].reverse().map((v, i) => (
          <div key={v.id} style={{ padding: '10px 0', borderTop: i ? '1px dashed var(--border)' : 0 }}>
            <div className="row">
              <span className="chip">
                {mdw(v.date)} 第{v.no}版
              </span>
              <span className="sub" style={{ fontSize: 12 }}>
                {new Date(v.createdAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>{describe(v.disturbance)}</div>
            <div className="sub" style={{ fontSize: 13.5 }}>
              案{v.planKey}「{v.planTitle}」・変更{v.changes.length}件・{v.disturbance.input === 'voice' ? '音声入力' : 'ボタン入力'}
            </div>
            <div className="row wrap" style={{ marginTop: 6 }}>
              <button className="btn ghost" style={{ minHeight: 40 }} onClick={() => navigate(`/day/${v.date}`)}>
                その日を見る
              </button>
              <button className="btn ghost" style={{ minHeight: 40 }} onClick={() => navigate(`/publish?ver=${v.id}`)}>
                LINE連絡文
              </button>
              {i === 0 && (
                <button
                  className="btn ghost"
                  style={{ minHeight: 40, color: 'var(--danger)' }}
                  onClick={() => {
                    setState((s) => ({ ...s, versions: s.versions.slice(0, -1) }))
                    toast('直前の公開を取り消しました')
                  }}
                >
                  この公開を取り消す
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
