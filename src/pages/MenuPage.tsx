import { Icon, navigate } from '../components/ui'
import { HistoryBlock } from './SettingsPage'

export function MenuPage() {
  const items = [
    { to: '/import', label: '勤務表の取り込み（Excel）', icon: Icon.upload },
    { to: '/publish', label: '公開・LINE連絡', icon: Icon.send },
    { to: '/settings', label: '設定（職員・シフト記号）', icon: Icon.gear },
  ]
  return (
    <div>
      <div className="page-title">
        <h1>メニュー</h1>
      </div>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <ul className="menu-list">
          {items.map((it) => (
            <li key={it.to}>
              <button onClick={() => navigate(it.to)}>
                <it.icon />
                <span className="grow">{it.label}</span>
                <Icon.right />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <HistoryBlock />
    </div>
  )
}
