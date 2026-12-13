import { useEffect, useMemo, useState } from 'react'
import { staffName } from '../lib/demo'
import { mdw } from '../lib/time'
import { nextVersionNo, publishDraft, setState, useStore } from '../lib/store'
import { affectedStaff, groupMessage, lineShareUrl, personalMessage, shareUrl } from '../lib/line'
import { ChangeItem } from '../components/ChangeItem'
import { Icon, navigate, toast } from '../components/ui'
import { describe } from './PlansPage'

export function PublishPage({ verId }: { verId?: string | null }) {
  const draft = useStore((s) => s.draft)
  const versions = useStore((s) => s.versions)
  const acks = useStore((s) => s.acks)
  const nextNo = useStore((s) => (s.draft ? nextVersionNo(s, s.draft.disturbance.date) : 0))
  const ver = (verId && versions.find((v) => v.id === verId)) || versions[versions.length - 1] || null
  const [justPublished, setJustPublished] = useState(false)
  const [target, setTarget] = useState<string>('all')
  const [texts, setTexts] = useState<Record<string, string>>({})

  const origin = window.location.origin
  const staffIds = useMemo(() => (ver ? affectedStaff(ver) : []), [ver])
  const urlFor = (sid?: string) => (ver ? shareUrl(origin, ver, versions, sid) : '')
  const generated = ver ? (target === 'all' ? groupMessage(ver, urlFor()) : personalMessage(ver, target, urlFor(target))) : ''
  const text = texts[`${ver?.id}:${target}`] ?? generated

  useEffect(() => setTarget('all'), [ver?.id])

  if (draft) {
    return (
      <div>
        <div className="page-title">
          <h1>公開・LINE連絡</h1>
        </div>
        <div className="card">
          <div className="row">
            <span className="chip warn">下書き</span>
            <b>{describe(draft.disturbance)}</b>
          </div>
          <div className="sub" style={{ marginTop: 4 }}>
            案{draft.plan.key}「{draft.plan.title}」・変更{draft.plan.changes.length}件
          </div>
          <ul className="change-list">
            {draft.plan.changes.map((c) => (
              <ChangeItem key={c.visitId} c={c} />
            ))}
          </ul>
        </div>
        <div className="sticky-actions">
          <button
            className="btn primary big block"
            onClick={() => {
              const v = publishDraft()
              if (v) {
                setJustPublished(true)
                navigate(`/publish?ver=${v.id}`, true)
                toast(`${mdw(v.date)} 第${v.no}版を公開しました`)
              }
            }}
          >
            <Icon.send />
            シフトを更新して公開（{mdw(draft.disturbance.date)} 第{nextNo}版）
          </button>
          <button
            className="btn ghost block"
            style={{ marginTop: 8 }}
            onClick={() => {
              setState((s) => ({ ...s, draft: null }))
              toast('下書きを取り消しました')
              navigate('/')
            }}
          >
            公開しないで取り消す
          </button>
        </div>
      </div>
    )
  }

  if (!ver) {
    return (
      <div>
        <div className="page-title">
          <h1>公開・LINE連絡</h1>
        </div>
        <div className="card">
          <div className="empty">
            まだ公開した変更はありません。
            <br />
            <button className="btn primary" style={{ marginTop: 10 }} onClick={() => navigate('/input')}>
              外乱を入力する
            </button>
          </div>
        </div>
      </div>
    )
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      toast('コピーしました。LINEに貼り付けてください')
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
      toast('コピーしました')
    }
  }
  const nativeShare = async () => {
    try {
      await navigator.share({ text })
    } catch {
      /* キャンセル */
    }
  }
  const acked = acks[ver.id] ?? []

  return (
    <div>
      <div className="page-title">
        <h1>公開・LINE連絡</h1>
      </div>
      {justPublished || verId ? (
        <div className="notice ok">
          <Icon.check />
          <div>
            <b>
              {mdw(ver.date)} 第{ver.no}版を公開しました
            </b>
            <div style={{ fontSize: 14 }}>変更した日は、週間・デイリーでピンクに強調されます。</div>
          </div>
        </div>
      ) : null}

      <h2>LINE用の連絡文</h2>
      <div className="seg" style={{ marginBottom: 8 }}>
        <button className={target === 'all' ? 'on' : ''} onClick={() => setTarget('all')}>
          全員向け
        </button>
        <button className={target !== 'all' ? 'on' : ''} onClick={() => setTarget(staffIds[0] ?? 'all')}>
          職員ごと
        </button>
      </div>
      {target !== 'all' && (
        <div className="pills" style={{ marginBottom: 8 }}>
          {staffIds.map((id) => (
            <button key={id} className={`pill ${target === id ? 'on' : ''}`} onClick={() => setTarget(id)}>
              {staffName(id)}
            </button>
          ))}
        </div>
      )}
      <textarea
        className="msg"
        value={text}
        onChange={(e) => setTexts((t) => ({ ...t, [`${ver.id}:${target}`]: e.target.value }))}
        aria-label="連絡文（編集できます）"
      />
      <div className="sub" style={{ fontSize: 12.5, marginTop: 2 }}>
        文面は自由に直せます。利用者名・住所・病名は入れていません（詳細はリンク先で確認）。
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
        <button className="btn big" onClick={copy}>
          <Icon.copy />
          コピー
        </button>
        <a className="btn line big" href={lineShareUrl(text)} target="_blank" rel="noopener noreferrer">
          <Icon.send />
          LINEで送る
        </a>
      </div>
      {'share' in navigator && (
        <button className="btn ghost block" style={{ marginTop: 8 }} onClick={nativeShare}>
          <Icon.share />
          その他の共有（端末の共有メニュー）
        </button>
      )}
      <p className="sub" style={{ fontSize: 12.5 }}>「LINEで送る」はLINEの共有画面を開くだけです。送り先を選んで送信するまで、自動では送られません。</p>

      <h2>LINEでの見え方</h2>
      <div className="line-preview">
        <div className="bubble">{text}</div>
      </div>
      <button className="btn block" style={{ marginTop: 10 }} onClick={() => navigate(urlFor(target === 'all' ? undefined : target).replace(origin, ''))}>
        リンク先を開いてみる
      </button>

      <h2>確認状況（任意機能）</h2>
      <div className="card">
        {staffIds.map((id) => (
          <div key={id} className="row" style={{ minHeight: 40 }}>
            <span className="grow">{staffName(id)}</span>
            {acked.includes(id) ? (
              <span className="chip ok">
                <Icon.check />
                確認済み
              </span>
            ) : (
              <span className="chip gray">未確認</span>
            )}
          </div>
        ))}
        <div className="sub" style={{ fontSize: 12.5, marginTop: 6 }}>職員がリンク先で「確認しました」を押すと変わります（デモではこの端末内のみ）。</div>
      </div>

      <h2>この版の変更</h2>
      <div className="card">
        <b>{describe(ver.disturbance)}</b>
        <div className="sub">
          案{ver.planKey}「{ver.planTitle}」
        </div>
        <ul className="change-list">
          {ver.changes.map((c) => (
            <ChangeItem key={c.visitId} c={c} />
          ))}
        </ul>
      </div>
    </div>
  )
}
