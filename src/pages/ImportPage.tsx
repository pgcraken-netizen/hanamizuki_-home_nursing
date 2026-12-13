import { useRef, useState } from 'react'
import { STAFF } from '../lib/demo'
import { dayNum, wd } from '../lib/time'
import { readFile, type ImportPreview } from '../lib/importer'
import { setState, useStore } from '../lib/store'
import { Icon, Sheet, navigate, toast } from '../components/ui'

export function ImportPage() {
  const codes = useStore((s) => s.codes)
  const importedFrom = useStore((s) => s.importedFrom)
  const [pv, setPv] = useState<ImportPreview | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState<{ row: number; date: string } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const load = async (f: File) => {
    setErr(null)
    setBusy(true)
    try {
      const p = await readFile(f, codes)
      if (!p.rows.length || !p.dates.length) throw new Error('職員の行と日付の列が見つかりませんでした。行＝職員、列＝日付の表か確認してください。')
      setPv(p)
    } catch (e) {
      setErr(e instanceof Error ? e.message : '読み取りに失敗しました')
    } finally {
      setBusy(false)
    }
  }
  const loadSample = async () => {
    const res = await fetch('/sample-kinmuhyo.xlsx')
    const blob = await res.blob()
    await load(new File([blob], 'サンプル勤務表_2026年12月.xlsx'))
  }

  const problems = pv ? pv.rows.reduce((n, r) => n + (r.staffId ? 0 : 1) + Object.values(r.cells).filter((c) => !c.code).length, 0) : 0
  const usedStaff = new Set(pv?.rows.map((r) => r.staffId).filter(Boolean))

  const commit = () => {
    if (!pv) return
    setState((s) => {
      const roster = structuredClone(s.roster)
      for (const r of pv.rows) {
        if (!r.staffId) continue
        for (const [d, c] of Object.entries(r.cells)) if (c.code) roster[r.staffId][d] = c.code
      }
      return { ...s, roster, importedFrom: pv.fileName }
    })
    toast('勤務表を取り込みました')
    setPv(null)
    navigate('/week')
  }

  return (
    <div>
      <div className="page-title">
        <h1>勤務表の取り込み</h1>
      </div>
      <div className="notice ok">
        <Icon.check />
        <div>
          取込済み：<b>{importedFrom}</b>
          <div style={{ fontSize: 13.5 }}>デモは12月分の勤務表が入った状態で始まります。</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div style={{ fontWeight: 700 }}>いつものExcelをそのまま</div>
        <div className="sub" style={{ fontSize: 14 }}>
          行＝職員、列＝日付、マス＝シフト記号（日・早・遅・半・休・有）の表に対応。読めなかったマスは黄色で示すので、タップして直してから取り込みます。
        </div>
        <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
          <button className="btn primary big" onClick={loadSample} disabled={busy}>
            <Icon.upload />
            サンプルExcelで試す
          </button>
          <button className="btn big" onClick={() => inputRef.current?.click()} disabled={busy}>
            ファイルを選ぶ（.xlsx / .csv）
          </button>
          <a className="sub" href="/sample-kinmuhyo.xlsx" download style={{ textAlign: 'center', fontSize: 13.5 }}>
            サンプルExcelをダウンロード
          </a>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv,.xls"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) load(f)
              e.target.value = ''
            }}
          />
        </div>
        {busy && <div className="sub" style={{ marginTop: 8 }}>読み取り中…</div>}
        {err && (
          <div className="notice warn" style={{ marginTop: 10 }}>
            <Icon.alert />
            {err}
          </div>
        )}
      </div>

      {pv && (
        <>
          <h2>プレビュー：{pv.fileName}</h2>
          {problems > 0 ? (
            <div className="notice warn" style={{ marginBottom: 10 }}>
              <Icon.alert />
              <div>
                読めなかった所が <b>{problems}件</b> あります（黄色）。勝手に推測して埋めないので、タップして直してください。
              </div>
            </div>
          ) : (
            <div className="notice ok" style={{ marginBottom: 10 }}>
              <Icon.check />
              すべて読み取れました。取り込めます。
            </div>
          )}
          <div className="imp-wrap">
            <table className="imp">
              <thead>
                <tr>
                  <th>職員</th>
                  {pv.dates.map((d) => (
                    <th key={d} className="num">
                      {dayNum(d)}
                      <br />
                      <span style={{ fontSize: 11 }}>{wd(d)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pv.rows.map((r, ri) => (
                  <tr key={ri}>
                    <td className={r.staffId ? '' : 'bad'}>
                      {r.staffId ? (
                        <b>{STAFF.find((s) => s.id === r.staffId)?.name}</b>
                      ) : (
                        <select
                          aria-label={`${r.rawName}を職員に対応付け`}
                          value=""
                          style={{ minHeight: 36, fontSize: 13, padding: '2px 4px', background: 'var(--warning-bg)' }}
                          onChange={(e) =>
                            setPv((p) => p && { ...p, rows: p.rows.map((x, i) => (i === ri ? { ...x, staffId: e.target.value } : x)) })
                          }
                        >
                          <option value="">「{r.rawName}」→?</option>
                          {STAFF.filter((s) => !usedStaff.has(s.id)).map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    {pv.dates.map((d) => {
                      const c = r.cells[d]
                      const label = c.code ? codes.find((x) => x.key === c.code)?.label : c.raw || '空欄'
                      return (
                        <td key={d} className={c.code ? (c.raw && codes.find((x) => x.key === c.code)?.symbols.includes(c.raw) ? '' : 'fixed') : 'bad'}>
                          <button onClick={() => setEdit({ row: ri, date: d })} aria-label={`${r.rawName} ${dayNum(d)}日 ${label}`}>
                            {c.code ? label?.slice(0, 2) : c.raw ? c.raw.slice(0, 3) : '？'}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sticky-actions">
            <button className="btn primary big block" disabled={problems > 0} onClick={commit}>
              {problems > 0 ? `あと${problems}件直すと取り込めます` : '取り込む'}
            </button>
          </div>
        </>
      )}

      {edit && pv && (
        <Sheet
          title={`${pv.rows[edit.row].rawName}　${dayNum(edit.date)}日(${wd(edit.date)})`}
          onClose={() => setEdit(null)}
        >
          <div className="sub" style={{ marginBottom: 8 }}>
            元の記号：「{pv.rows[edit.row].cells[edit.date].raw || '空欄'}」
          </div>
          <div className="pills">
            {codes.map((c) => (
              <button
                key={c.key}
                className={`pill ${pv.rows[edit.row].cells[edit.date].code === c.key ? 'on' : ''}`}
                onClick={() => {
                  setPv(
                    (p) =>
                      p && {
                        ...p,
                        rows: p.rows.map((x, i) =>
                          i === edit.row ? { ...x, cells: { ...x.cells, [edit.date]: { ...x.cells[edit.date], code: c.key } } } : x,
                        ),
                      },
                  )
                  setEdit(null)
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="sub" style={{ fontSize: 12.5, marginTop: 10 }}>
            よく出る記号は「設定 → シフト記号」に登録すると、次から自動で読めます。
          </div>
        </Sheet>
      )}
    </div>
  )
}
