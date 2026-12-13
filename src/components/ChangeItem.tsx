import type { Change } from '../lib/types'
import { clientName, staffName } from '../lib/demo'
import { fmt, md } from '../lib/time'
import { changeLabel } from '../lib/changes'

export function ChangeItem({ c }: { c: Change }) {
  const sameDay = c.after && c.after.date === c.before.date
  return (
    <li>
      <div className="row">
        <b>{clientName(c.clientId)}</b>
        <span className="sub" style={{ fontSize: 12.5 }}>{c.kind}</span>
        <span className="grow" />
        <span className={`chip ${c.after?.staffId == null && c.after ? 'warn' : ''}`}>{changeLabel(c)}</span>
      </div>
      <div className="ba num">
        <div className="b">
          {md(c.before.date)} {fmt(c.before.start)} {staffName(c.before.staffId)}
        </div>
        <div className="arrow" style={{ textAlign: 'center' }}>→</div>
        <div className={`a ${!c.after ? 'none' : ''}`}>
          {c.after ? (
            <>
              {!sameDay && `${md(c.after.date)} `}
              {fmt(c.after.start)} {staffName(c.after.staffId)}
            </>
          ) : (
            '訪問なし'
          )}
        </div>
      </div>
    </li>
  )
}
