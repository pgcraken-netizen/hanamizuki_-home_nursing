import { DEMO_TODAY } from './lib/demo'
import { fromCompact, mdw } from './lib/time'
import { useStore } from './lib/store'
import { Icon, ToastHost, navigate, useLocation } from './components/ui'
import { DayPage } from './pages/DayPage'
import { WeekPage } from './pages/WeekPage'
import { InputPage } from './pages/InputPage'
import { PlansPage } from './pages/PlansPage'
import { PublishPage } from './pages/PublishPage'
import { MePage } from './pages/MePage'
import { LinkPage } from './pages/LinkPage'
import { ImportPage } from './pages/ImportPage'
import { SettingsPage } from './pages/SettingsPage'
import { MenuPage } from './pages/MenuPage'

function route(path: string, search: string) {
  const q = new URLSearchParams(search)
  let m: RegExpMatchArray | null
  if (path === '/' || path === '/today') return { tab: 'today', el: <DayPage date={DEMO_TODAY} /> }
  if ((m = path.match(/^\/day\/(\d{4}-\d{2}-\d{2})$/))) return { tab: m[1] === DEMO_TODAY ? 'today' : 'week', el: <DayPage date={m[1]} /> }
  if (path === '/week') return { tab: 'week', el: <WeekPage /> }
  if ((m = path.match(/^\/week\/(\d{4}-\d{2}-\d{2})$/))) return { tab: 'week', el: <WeekPage start={m[1]} /> }
  if (path === '/input') return { tab: 'input', el: <InputPage initialDate={q.get('date') ?? undefined} /> }
  if (path === '/plans') return { tab: 'input', el: <PlansPage /> }
  if (path === '/publish') return { tab: 'menu', el: <PublishPage verId={q.get('ver')} /> }
  if (path === '/me') return { tab: 'me', el: <MePage /> }
  if ((m = path.match(/^\/d\/(\d{8})$/)) && fromCompact(m[1])) return { tab: 'me', el: <LinkPage ymd={m[1]} search={search} /> }
  if (path === '/import') return { tab: 'menu', el: <ImportPage /> }
  if (path === '/settings') return { tab: 'menu', el: <SettingsPage /> }
  if (path === '/menu') return { tab: 'menu', el: <MenuPage /> }
  return { tab: 'today', el: <DayPage date={DEMO_TODAY} /> }
}

const TABS = [
  { key: 'today', label: '今日', to: '/', icon: Icon.today },
  { key: 'week', label: '週間', to: '/week', icon: Icon.week },
  { key: 'input', label: '外乱入力', to: '/input', icon: Icon.mic, fab: true },
  { key: 'me', label: '職員画面', to: '/me', icon: Icon.phone },
  { key: 'menu', label: 'メニュー', to: '/menu', icon: Icon.menu },
]

const SIDE = [
  { key: 'today', label: '今日のシフト', to: '/', icon: Icon.today },
  { key: 'week', label: '週間予定', to: '/week', icon: Icon.week },
  { key: 'input', label: '外乱を入力', to: '/input', icon: Icon.mic },
  { key: 'publish', label: '公開・LINE連絡', to: '/publish', icon: Icon.send },
  { key: 'me', label: '職員の画面', to: '/me', icon: Icon.phone },
  { key: 'import', label: '勤務表の取り込み', to: '/import', icon: Icon.upload },
  { key: 'settings', label: '設定・履歴', to: '/settings', icon: Icon.gear },
]

export default function App() {
  const { path, search } = useLocation()
  const { tab, el } = route(path, search)
  const draft = useStore((s) => s.draft)
  const sideKey = path.startsWith('/publish') ? 'publish' : path.startsWith('/import') ? 'import' : path.startsWith('/settings') ? 'settings' : tab
  const isLink = path.startsWith('/d/')
  const linkDate = isLink ? fromCompact(path.slice(3)) : null

  return (
    <div className="app">
      <aside className="sidebar" aria-label="メニュー">
        <img src="/logo.png" alt="訪問看護ステーション 花みずき＋" className="logo" />
        {SIDE.map((s) => (
          <button key={s.key} className={`side-link ${sideKey === s.key ? 'on' : ''}`} onClick={() => navigate(s.to)}>
            <s.icon />
            {s.label}
            {s.key === 'publish' && draft && <span className="chip warn" style={{ marginLeft: 'auto' }}>下書き</span>}
          </button>
        ))}
        <div style={{ marginTop: 'auto' }} className="sub">
          デモ（架空データ）
        </div>
      </aside>
      <div>
        <header className="topbar">
          <img src="/logo.png" alt="訪問看護ステーション 花みずき＋" className="logo" onClick={() => navigate('/')} />
          <span className="desk-only" style={{ fontWeight: 700, color: 'var(--brand-brown)' }}>
            シフト管理
          </span>
          <div className="row">
            <span className="today-chip num">{linkDate ? mdw(linkDate) : `今日 ${mdw(DEMO_TODAY)}`}</span>
            <button className="btn primary desk-only" onClick={() => navigate('/input')}>
              <Icon.mic />
              外乱を入力
            </button>
          </div>
        </header>
        <main className="main" key={path + search}>
          {el}
          <div className="footer-note">
            訪問看護ステーション 花みずき＋　シフト管理デモ
            <br />
            表示している職員・利用者・予定はすべて架空です
          </div>
        </main>
      </div>
      <nav className="tabbar" aria-label="タブ">
        {TABS.map((t) => (
          <button key={t.key} className={`tab ${t.fab ? 'fab' : ''} ${tab === t.key ? 'on' : ''}`} onClick={() => navigate(t.to)} aria-current={tab === t.key ? 'page' : undefined}>
            {t.fab ? (
              <div className="fab-circle">
                <t.icon />
              </div>
            ) : (
              <t.icon />
            )}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <ToastHost />
    </div>
  )
}
