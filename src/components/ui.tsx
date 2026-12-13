import { useEffect, useState, type ReactNode } from 'react'

// ---------- ルーター ----------
export function navigate(to: string, replace = false) {
  if (replace) history.replaceState(null, '', to)
  else history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0 })
}
export function useLocation() {
  const [loc, setLoc] = useState(() => ({ path: location.pathname, search: location.search }))
  useEffect(() => {
    const f = () => setLoc({ path: location.pathname, search: location.search })
    window.addEventListener('popstate', f)
    return () => window.removeEventListener('popstate', f)
  }, [])
  return loc
}

// ---------- トースト ----------
let toastSet: ((s: string | null) => void) | null = null
export function toast(msg: string) {
  toastSet?.(msg)
}
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    toastSet = setMsg
    return () => {
      toastSet = null
    }
  }, [])
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 2400)
    return () => clearTimeout(t)
  }, [msg])
  return msg ? (
    <div className="toast" role="status">
      {msg}
    </div>
  ) : null
}

// ---------- ボトムシート ----------
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onClose])
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}

// ---------- アイコン（丸みのある線画） ----------
const P = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}
export const Icon = {
  today: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="3.5" y="5" width="17" height="15" rx="3.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <circle cx="12" cy="15" r="2" fill="currentColor" />
    </svg>
  ),
  week: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="3.5" y="5" width="17" height="15" rx="3.5" />
      <path d="M3.5 10h17M8.5 10v10M13.5 10v10" />
    </svg>
  ),
  mic: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  ),
  plus: () => (
    <svg viewBox="0 0 24 24" {...P} strokeWidth={2.6}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  phone: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="6.5" y="2.5" width="11" height="19" rx="3" />
      <path d="M10.5 18.5h3" />
    </svg>
  ),
  menu: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  ),
  upload: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 15v2.5A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V15" />
    </svg>
  ),
  gear: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  ),
  history: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5" />
      <path d="M3.5 4v4.5H8M12 7.5V12l3 2" />
    </svg>
  ),
  send: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z" />
    </svg>
  ),
  left: () => (
    <svg viewBox="0 0 24 24" {...P} strokeWidth={2.4}>
      <path d="m14.5 6-6 6 6 6" />
    </svg>
  ),
  right: () => (
    <svg viewBox="0 0 24 24" {...P} strokeWidth={2.4}>
      <path d="m9.5 6 6 6-6 6" />
    </svg>
  ),
  alert: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 3.5 2.5 20h19L12 3.5z" />
      <path d="M12 10v4.5M12 17.5h.01" />
    </svg>
  ),
  check: () => (
    <svg viewBox="0 0 24 24" {...P} strokeWidth={2.6}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  ),
  refresh: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M20 11a8 8 0 0 0-14.3-4.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.5l1.7-2M20 20v-4.5h-4.5" />
    </svg>
  ),
  copy: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
      <path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5" />
    </svg>
  ),
  share: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
      <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
    </svg>
  ),
  sick: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0M18 3.5v4M16 5.5h4" />
    </svg>
  ),
  clock: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  ),
  cancel: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </svg>
  ),
  calendar: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="3.5" y="5" width="17" height="15" rx="3.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17M9 15h6M13 13l2 2-2 2" />
    </svg>
  ),
  half: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20a6 6 0 0 1 12 0M15.5 11.5h6M18.5 8.5l3 3-3 3" />
    </svg>
  ),
  flower: () => (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.5c1.7 0 2.8 1.6 2.6 3.6 1.7-1.1 3.7-.7 4.3.9.6 1.7-.6 3.2-2.5 3.8 1.8.8 2.6 2.6 1.6 4-1 1.4-2.9 1.3-4.3 0 .1 2-1 3.6-2.6 3.7-1.7-.1-2.7-1.7-2.6-3.7-1.4 1.3-3.3 1.4-4.3 0-1-1.4-.2-3.2 1.6-4-1.9-.6-3.1-2.1-2.5-3.8.6-1.6 2.6-2 4.3-.9C9.2 4.1 10.3 2.5 12 2.5z" opacity=".9" />
      <circle cx="12" cy="11" r="2.2" fill="#fff" />
    </svg>
  ),
}

export function Avatar({ name, role, off }: { name: string; role?: string; off?: boolean }) {
  return (
    <div className={`avatar ${role === '理学療法士' ? 'pt' : ''} ${off ? 'off' : ''}`} aria-hidden>
      {name.replace('職員', '')}
    </div>
  )
}
