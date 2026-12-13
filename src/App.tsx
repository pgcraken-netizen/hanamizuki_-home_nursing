import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flower2,
  House,
  LayoutDashboard,
  LogOut,
  Phone,
  Send,
  ShieldCheck,
  Users,
  ClipboardList,
  HeartHandshake,
  RefreshCw,
} from "lucide-react";
import { change, KEY, seed, TODAY, type Action, type State } from "./store";
import "./App.css";
const menu = [
  ["today", "今日の勤務", Clock3],
  ["shift", "勤務シフト", CalendarDays],
  ["changes", "変更確認", RefreshCw],
  ["leave", "希望休申請", HeartHandshake],
  ["oncall", "オンコール", Phone],
  ["absence", "欠勤・連絡", Send],
] as const;
function App() {
  const [initial] = useState(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (!Array.isArray(s.staff) || !s.publications?.length) throw Error();
        return { s: s as State, error: "" };
      }
      return { s: seed(), error: "" };
    } catch {
      return {
        s: seed(),
        error: "保存データを読み込めません。デモをリセットしてください。",
      };
    }
  });
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [s, setS] = useState(initial.s),
    [error, setError] = useState(initial.error),
    [actor, setActor] = useState("0"),
    [page, setPage] = useState(location.hash.slice(1) || "home"),
    [toast, setToast] = useState(""),
    [online, setOnline] = useState(navigator.onLine),
    [month, setMonth] = useState(11),
    [year, setYear] = useState(2026),
    [list, setList] = useState(false);
  const user = s.staff.find((x) => x.id === actor)!,
    admin = user.role === "admin",
    latest = s.publications.at(-1)!,
    pending = s.requests.filter((x) => x.status === "申請中"),
    unread = latest.recipients.filter((id) => !latest.ack[id]),
    own = s.requests.filter((x) => x.staffId === actor);
  useEffect(() => {
    const hash = () => setPage(location.hash.slice(1) || "home");
    const sync = () => {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) setS(JSON.parse(raw));
      } catch {
        setError("保存データを読み込めません。");
      }
    };
    const net = () => setOnline(navigator.onLine);
    window.addEventListener("hashchange", hash);
    window.addEventListener("storage", sync);
    window.addEventListener("online", net);
    window.addEventListener("offline", net);
    return () => {
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("storage", sync);
      window.removeEventListener("online", net);
      window.removeEventListener("offline", net);
    };
  }, []);
  function go(p: string) {
    setRequestId(crypto.randomUUID());
    location.hash = p;
    setPage(p);
    setToast("");
    setError("");
  }
  function act(a: Action) {
    try {
      if (!online)
        throw Error(
          "オフラインのため保存できません。接続後に再送信してください。",
        );
      const raw = localStorage.getItem(KEY);
      const current = raw ? (JSON.parse(raw) as State) : s;
      const next = change(current, actor, a);
      localStorage.setItem(KEY, JSON.stringify(next));
      setS(next);
      setError("");
      setToast("保存しました");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const name = (id: string) =>
    s.staff.find((x) => x.id === id)?.name || "未設定";
  const dateLabel = (d: string) =>
    new Date(d + "T12:00:00").toLocaleDateString("ja-JP", {
      month: "long",
      day: "numeric",
      weekday: "short",
    });
  const title =
    page === "home"
      ? admin
        ? "ステーションの今日"
        : "おかえりなさい。"
      : page === "admin"
        ? "管理者ホーム"
        : page === "requests"
          ? "申請・連絡の管理"
          : page === "publish"
            ? "勤務表の公開"
            : page === "staff"
              ? "職員管理"
              : page === "history"
                ? "わたしの申請"
                : menu.find((x) => x[0] === page)?.[1] ||
                  "ページが見つかりません";
  function requestForm(absence: boolean) {
    return (
      <>
        <div className="notice">
          {absence
            ? "急ぎの連絡は、これまでどおり電話もご利用ください。"
            : "希望する日と時間帯を選ぶだけ。詳細な理由は不要です。"}
        </div>
        <form
          className="card form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            act({
              type: "request",
              request: {
                id: String(f.get("key")),
                staffId: actor,
                type: String(f.get("type")),
                date: String(f.get("date")),
                time: String(f.get("time")),
                note: String(f.get("note")),
                contact: String(f.get("contact") || ""),
                status: "申請中",
              },
            });
          }}
          key={page}
        >
          <input type="hidden" name="key" value={requestId} />
          <label>
            連絡の種類
            <select name="type">
              {(absence ? ["欠勤", "遅刻", "早退"] : ["希望休"]).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            希望日・対象日 <span>必須</span>
            <input
              name="date"
              type="date"
              required
              min={TODAY}
              defaultValue={TODAY}
            />
          </label>
          <label>
            時間帯 <span>必須</span>
            <select name="time">
              <option>終日</option>
              <option>午前</option>
              <option>午後</option>
              <option>9:00–10:00</option>
              <option>16:00–17:30</option>
            </select>
          </label>
          {absence && (
            <label>
              連絡可否
              <select name="contact">
                <option>連絡可能</option>
                <option>折り返し連絡します</option>
              </select>
            </label>
          )}
          <label>
            補足 <small>任意・健康情報は記入しないでください</small>
            <textarea
              name="note"
              maxLength={200}
              placeholder="必要な連絡事項があれば入力"
            />
          </label>
          <button className="primary" disabled={!online}>
            <Send size={18} /> {absence ? "連絡する" : "申請する"}
          </button>
        </form>
        <RequestList items={own} />
      </>
    );
  }
  function RequestList({ items }: { items: State["requests"] }) {
    return (
      <section className="card">
        <h2>申請・連絡の履歴</h2>
        {!items.length ? (
          <p className="empty">申請はまだありません。</p>
        ) : (
          items.map((r) => (
            <div className="row request" key={r.id}>
              <div>
                <b>
                  {admin ? name(r.staffId) + " · " : ""}
                  {r.type}
                </b>
                <p>
                  {dateLabel(r.date)} / {r.time}
                </p>
                {r.note && <p>{r.note}</p>}
                {r.contact && <small>{r.contact}</small>}
              </div>
              <span
                className={`badge ${r.status === "承認" ? "green" : "amber"}`}
              >
                {r.status}
              </span>
              {admin && r.status === "申請中" && (
                <div className="actions">
                  {["承認", "却下", "差戻し"].map((status) => (
                    <button
                      key={status}
                      onClick={() =>
                        act({ type: "decision", id: r.id, status })
                      }
                    >
                      {status}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </section>
    );
  }
  const shiftCard = (
    <section className="card shift-card">
      <div className="row">
        <span className="eyebrow">TODAY'S SHIFT</span>
        <span className="badge green">● 出勤</span>
      </div>
      <h2>今日の勤務</h2>
      <div className="hours">
        {latest.after}
        <span>休憩 60分</span>
      </div>
      <div className="row foot">
        <span>
          <CalendarDays size={17} /> {dateLabel(TODAY)}
        </span>
        <span>確定版 v{latest.version}</span>
      </div>
    </section>
  );
  const adminHome = (
    <>
      <div className="stats">
        {[
          ["未処理の申請", pending.length, "requests"],
          ["変更の未確認", unread.length, "changes"],
          ["本日の当番", name(s.onCall[TODAY]), "oncall"],
        ].map(([label, count, p]) => (
          <button className="card" key={label} onClick={() => go(String(p))}>
            <span>{label}</span>
            <strong>{count}</strong>
            <small>詳細を確認 →</small>
          </button>
        ))}
      </div>
      <RequestList items={pending} />
      <section className="card">
        <h2>管理メニュー</h2>
        <div className="quick">
          {[
            ["publish", "勤務表を公開", CalendarDays],
            ["staff", "職員を管理", Users],
            ["oncall", "当番を管理", Phone],
          ].map(([p, l, I]) => {
            const Icon = I as typeof Phone;
            return (
              <button key={String(p)} onClick={() => go(String(p))}>
                <Icon />
                <b>{String(l)}</b>
                <ArrowRight size={18} />
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
  return (
    <>
      <div className="demo-bar">
        <span>DEMO</span> 架空データの体験版 · LINE実送信なし{" "}
        <span className="demo-date">基準日 2026.12.14</span>
      </div>
      <aside>
        <a className="brand" href="#home">
          <Flower2 />
          <div>
            <small>訪問看護ステーション</small>
            <strong>
              花みずき<span>＋</span>
            </strong>
            <small>
              つながる <em>梅プラン</em>
            </small>
          </div>
        </a>
        <div className="workspace-label">STAFF WORKSPACE</div>
        <nav>
          <button
            className={page === "home" ? "selected" : ""}
            onClick={() => go("home")}
          >
            <House />
            ホーム
          </button>
          {menu.map(([p, l, I]) => (
            <button
              className={page === p ? "selected" : ""}
              key={p}
              onClick={() => go(p)}
            >
              <I />
              {l}
              {p === "changes" && unread.includes(actor) && <i />}
            </button>
          ))}
          <button onClick={() => go("history")}>
            <ClipboardList />
            申請履歴
          </button>
          {admin && (
            <>
              <div className="workspace-label">MANAGEMENT</div>
              {[
                ["admin", "管理者ホーム", LayoutDashboard],
                ["requests", "申請管理", ClipboardList],
                ["publish", "勤務表公開", CalendarDays],
                ["staff", "職員管理", Users],
              ].map(([p, l, I]) => {
                const Icon = I as typeof Users;
                return (
                  <button key={String(p)} onClick={() => go(String(p))}>
                    <Icon />
                    {String(l)}
                  </button>
                );
              })}
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <Flower2 />
          <p>
            伝わる安心。
            <br />
            つながる毎日。
          </p>
          <small>文字ロゴは仮表示です</small>
        </div>
      </aside>
      <div className="shell">
        <header>
          <span className="mobile-brand">
            <Flower2 size={24} />
            花みずき＋
          </span>
          <span className="desktop-header">
            花みずき＋ つながる{" "}
            <span className="muted"> / {admin ? "管理者" : "スタッフ"}</span>
          </span>
          <div className="header-actions">
            <button aria-label="お知らせ" onClick={() => go("changes")}>
              <Bell size={21} />
              {unread.includes(actor) && <i />}
            </button>
            <span className="avatar">{user.name.replace("職員", "")}</span>
            <label className="switcher">
              <span>デモ利用者</span>
              <select
                aria-label="デモ利用者"
                value={actor}
                onChange={(e) => {
                  setActor(e.target.value);
                  go("home");
                }}
              >
                {s.staff
                  .filter((x) => !x.invited)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                      {x.role === "admin" ? "（管理者）" : ""}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <p className="eyebrow">HANAMIZUKI PLUS / TSUNAGARU</p>
              <h1>{title}</h1>
              <p className="muted">
                {page === "home"
                  ? `${user.name}さん、今日も一日よろしくお願いします。`
                  : "必要なことを、わかりやすく。"}
              </p>
            </div>
            <span className="date-chip">
              12<span>14</span>月曜日
            </span>
          </div>
          {!online && (
            <div role="alert" className="error">
              オフラインです。表示は保存済みデータです。接続後に操作してください。
            </div>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {toast && (
            <div role="status" className="success">
              <Check size={18} />
              {toast}
              <button onClick={() => setToast("")}>閉じる</button>
            </div>
          )}
          {!user.active ? (
            <div className="card empty">
              <ShieldCheck />
              <h2>このアカウントは無効です</h2>
              <p>管理者にお問い合わせください。</p>
            </div>
          ) : ["admin", "requests", "publish", "staff"].includes(page) &&
            !admin ? (
            <div className="card empty">
              <ShieldCheck />
              <h2>管理者権限が必要です</h2>
              <p>この画面は閲覧できません。</p>
              <button onClick={() => go("home")}>ホームへ戻る</button>
            </div>
          ) : (
            <>
              {page === "home" &&
                (admin ? (
                  adminHome
                ) : (
                  <>
                    {unread.includes(actor) && (
                      <button
                        className="alert-link"
                        onClick={() => go("changes")}
                      >
                        <span className="alert-icon">
                          <Bell />
                        </span>
                        <span>
                          <b>勤務表に変更があります</b>
                          <small>
                            最新の内容を確認して、確認ボタンを押してください
                          </small>
                        </span>
                        <span className="badge">未確認 1件</span>
                        <ChevronRight />
                      </button>
                    )}
                    <div className="home-grid">
                      {shiftCard}
                      <section className="card oncall-card">
                        <span className="eyebrow">ON CALL</span>
                        <div className="row">
                          <h2>本日のオンコール</h2>
                          <Phone className="pink" />
                        </div>
                        <strong>
                          {name(s.onCall[TODAY])}
                          <small> さん</small>
                        </strong>
                        <p>17:30 〜 翌 9:00</p>
                        <button
                          className="text-button"
                          onClick={() => go("oncall")}
                        >
                          当番表を確認 <ArrowRight size={16} />
                        </button>
                      </section>
                    </div>
                    <div className="section-title">
                      <h2>いつものメニュー</h2>
                      <small>確認も連絡も、ここから。</small>
                    </div>
                    <div className="quick main-quick">
                      {menu.map(([p, l, I]) => (
                        <button key={p} onClick={() => go(p)}>
                          <span className="icon-box">
                            <I />
                          </span>
                          <span>
                            <b>{l}</b>
                            <small>
                              {
                                {
                                  today: "今日の時間を確認",
                                  shift: "今月の勤務をチェック",
                                  changes: "変更内容を確認",
                                  leave: "お休みの希望を送る",
                                  oncall: "担当者を確認",
                                  absence: "欠勤・遅刻・早退を連絡",
                                }[p]
                              }
                            </small>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      ))}
                    </div>
                    <section className="card info-card">
                      <span className="icon-box">
                        <ClipboardList />
                      </span>
                      <div>
                        <h2>申請の状況</h2>
                        <p>
                          {own.length
                            ? `${own.length}件の申請・連絡があります`
                            : "いまのところ、申請はありません。"}
                        </p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => go("history")}
                      >
                        履歴を見る <ArrowRight size={16} />
                      </button>
                    </section>
                    <div className="gentle-note">
                      <Flower2 />
                      <span>連絡をシンプルに。看護に集中できる毎日へ。</span>
                    </div>
                  </>
                ))}
              {page === "today" && (
                <>
                  {shiftCard}
                  <div className="notice">
                    訪問予定は、事業所の既存の予定表をご確認ください。
                  </div>
                </>
              )}
              {page === "shift" && (
                <section className="card">
                  <div className="row">
                    <h2>勤務シフト</h2>
                    <span className="badge green">
                      確定版 v{latest.version}
                    </span>
                  </div>
                  <p className="muted">
                    更新 {new Date(latest.at).toLocaleString("ja-JP")} ·{" "}
                    {year === 2026 && month === 11
                      ? "12月のデモ勤務表"
                      : "この月は未公開です"}
                  </p>
                  <div className="month-nav">
                    <button
                      aria-label="前月"
                      onClick={() => {
                        if (month === 0) {
                          setYear(year - 1);
                          setMonth(11);
                        } else setMonth(month - 1);
                      }}
                    >
                      <ChevronLeft />
                    </button>
                    <h2>
                      {year}年 {month + 1}月
                    </h2>
                    <button
                      aria-label="翌月"
                      onClick={() => {
                        if (month === 11) {
                          setYear(year + 1);
                          setMonth(0);
                        } else setMonth(month + 1);
                      }}
                    >
                      <ChevronRight />
                    </button>
                    <button onClick={() => setList(!list)}>
                      {list ? "カレンダー" : "リスト"}表示
                    </button>
                  </div>
                  {year === 2026 && month === 11 ? (
                    <div className={list ? "calendar-list" : "calendar"}>
                      {!list &&
                        "月火水木金土日"
                          .split("")
                          .map((x) => <b key={x}>{x}</b>)}
                      {!list && <div />}
                      {Array.from({ length: 31 }, (_, i) => {
                        const d = i + 1,
                          day = new Date(2026, 11, d).getDay(),
                          off = day === 0 || day === 6;
                        return (
                          <div
                            key={d}
                            className={`${off ? "off" : ""} ${d === 14 ? "current" : ""}`}
                          >
                            <strong>{d}</strong>
                            <span>{off ? "休み" : "出勤"}</span>
                            {list && !off && <span>{latest.after}</span>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="empty">公開された勤務表がありません。</p>
                  )}
                  <p className="muted">
                    出勤日の勤務時間 {latest.after} / 休憩60分
                  </p>
                  <small>
                    申請の承認後、勤務表への反映は管理者が既存の正本で調整します。
                  </small>
                </section>
              )}
              {page === "leave" && requestForm(false)}
              {page === "absence" && requestForm(true)}
              {page === "history" && <RequestList items={own} />}
              {page === "changes" && (
                <>
                  {s.publications
                    .slice()
                    .reverse()
                    .map((p) => (
                      <section className="card" key={p.version}>
                        <div className="row">
                          <h2>勤務表が更新されました</h2>
                          <span className="badge">
                            v{p.version}
                            {p.version === latest.version ? " 最新版" : " 旧版"}
                          </span>
                        </div>
                        <p className="muted">
                          {new Date(p.at).toLocaleString("ja-JP")}
                        </p>
                        <div className="comparison">
                          <div>
                            <small>変更前</small>
                            <strong>{p.before}</strong>
                          </div>
                          <ArrowRight />
                          <div>
                            <small>変更後</small>
                            <strong>{p.after}</strong>
                          </div>
                        </div>
                        <p>変更理由：{p.reason}</p>
                        <p className="muted">
                          通知：デモ・未送信（本人確認とは別に管理）
                        </p>
                        {p.recipients.includes(actor) &&
                          (p.ack[actor] ? (
                            <p className="success">
                              <Check size={18} />
                              確認済み ·{" "}
                              {new Date(p.ack[actor]).toLocaleString("ja-JP")}
                            </p>
                          ) : (
                            <button
                              className="primary"
                              onClick={() =>
                                act({ type: "ack", version: p.version })
                              }
                            >
                              <Check size={18} />
                              内容を確認しました
                            </button>
                          ))}
                        {admin && (
                          <div className="ack-list">
                            <h3>職員別の確認状況</h3>
                            {p.recipients.map((id) => (
                              <div className="row" key={id}>
                                <span>{name(id)}</span>
                                <span
                                  className={`badge ${p.ack[id] ? "green" : "amber"}`}
                                >
                                  {p.ack[id] ? "確認済み" : "未確認"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    ))}
                </>
              )}
              {page === "oncall" && (
                <>
                  <section className="card">
                    <h2>オンコール当番表</h2>
                    {Object.entries(s.onCall)
                      .sort()
                      .map(([date, id]) => (
                        <div className="row" key={date}>
                          <span>
                            {dateLabel(date)}
                            {date === TODAY && (
                              <span className="badge">今日</span>
                            )}
                          </span>
                          <b>{name(id)}</b>
                          <small>17:30〜翌9:00</small>
                        </div>
                      ))}
                  </section>
                  {admin && (
                    <form
                      className="card form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        act({
                          type: "oncall",
                          date: String(f.get("date")),
                          staffId: String(f.get("staff")),
                        });
                      }}
                    >
                      <h2>当番を変更</h2>
                      <label>
                        日付
                        <input
                          type="date"
                          name="date"
                          required
                          defaultValue={TODAY}
                        />
                      </label>
                      <label>
                        担当者
                        <select name="staff">
                          {s.staff
                            .filter((x) => x.active && !x.invited)
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <button className="primary">当番を保存</button>
                    </form>
                  )}
                </>
              )}
              {page === "admin" && adminHome}
              {page === "requests" && <RequestList items={s.requests} />}
              {page === "publish" && (
                <>
                  <div className="notice">
                    構造化した架空勤務データを改訂します。PDF /
                    Excelのアップロードは本番接続時に実装します。
                  </div>
                  <form
                    className="card form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      act({
                        type: "publish",
                        after: `${f.get("start")}–${f.get("end")}`,
                        reason: String(f.get("reason")),
                      });
                    }}
                  >
                    <h2>12月の勤務表 · 新しい版を公開</h2>
                    <p>
                      現在 v{latest.version} / {latest.after}
                    </p>
                    <label>
                      開始時刻
                      <input
                        required
                        name="start"
                        type="time"
                        defaultValue="09:00"
                      />
                    </label>
                    <label>
                      終了時刻
                      <input
                        required
                        name="end"
                        type="time"
                        defaultValue="17:00"
                      />
                    </label>
                    <label>
                      変更理由
                      <input
                        name="reason"
                        required
                        maxLength={100}
                        placeholder="例：勤務時間の調整"
                      />
                    </label>
                    <p>
                      有効な職員{" "}
                      {s.staff.filter((x) => x.active && !x.invited).length}
                      名が新たに未確認になります。
                    </p>
                    <button className="primary">改訂版を公開する</button>
                  </form>
                  <section className="card">
                    <h2>公開履歴</h2>
                    {s.publications
                      .slice()
                      .reverse()
                      .map((p) => (
                        <div className="row" key={p.version}>
                          <b>v{p.version}</b>
                          <span>{p.after}</span>
                          <small>
                            {new Date(p.at).toLocaleString("ja-JP")}
                          </small>
                        </div>
                      ))}
                  </section>
                </>
              )}
              {page === "staff" && (
                <>
                  <form
                    className="card form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      act({
                        type: "invite",
                        name: String(new FormData(e.currentTarget).get("name")),
                      });
                      e.currentTarget.reset();
                    }}
                  >
                    <h2>職員を招待</h2>
                    <p className="muted">
                      デモでは招待登録 →
                      本人照合済みにする操作を体験できます。メール・LINEは送信しません。
                    </p>
                    <label>
                      架空の表示名
                      <input
                        name="name"
                        required
                        maxLength={30}
                        placeholder="職員K"
                      />
                    </label>
                    <button className="primary">招待を登録</button>
                  </form>
                  <section className="card">
                    <h2>職員一覧</h2>
                    {s.staff.map((x) => (
                      <div className="row" key={x.id}>
                        <b>{x.name}</b>
                        <span className="badge">
                          {x.invited ? "招待中" : x.active ? "有効" : "無効"} /{" "}
                          {x.role === "admin" ? "管理者" : "スタッフ"}
                        </span>
                        {x.invited && (
                          <button
                            onClick={() => act({ type: "activate", id: x.id })}
                          >
                            本人照合済みにする
                          </button>
                        )}
                        {x.id !== actor && (
                          <button
                            onClick={() => act({ type: "toggle", id: x.id })}
                          >
                            {x.active ? "無効化" : "再有効化"}
                          </button>
                        )}
                      </div>
                    ))}
                  </section>
                  <section className="card">
                    <h2>デモ操作履歴</h2>
                    {s.audit.length ? (
                      s.audit.slice(0, 20).map((x, i) => (
                        <p className="audit" key={i}>
                          {x}
                        </p>
                      ))
                    ) : (
                      <p>操作履歴はありません。</p>
                    )}
                  </section>
                </>
              )}
            </>
          )}
          <footer>
            <span>
              花みずき＋ つながる <small>梅プラン / デモ</small>
            </span>
            <button
              onClick={() => {
                if (
                  confirm("このブラウザのデモデータを初期状態に戻しますか？")
                ) {
                  try {
                    localStorage.removeItem(KEY);
                    setS(seed());
                    setActor("0");
                    go("home");
                  } catch {
                    setError("データを削除できません。");
                  }
                }
              }}
            >
              <LogOut size={14} />
              デモをリセット
            </button>
          </footer>
        </main>
      </div>
      <nav className="bottom-nav">
        {[
          ["home", "ホーム", House],
          ["shift", "シフト", CalendarDays],
          ["history", "申請", ClipboardList],
          ["changes", "お知らせ", Bell],
          ...(admin ? [["admin", "管理", LayoutDashboard]] : []),
        ].map(([p, l, I]) => {
          const Icon = I as typeof House;
          return (
            <button
              key={String(p)}
              className={page === p ? "selected" : ""}
              onClick={() => go(String(p))}
            >
              <Icon size={21} />
              {String(l)}
            </button>
          );
        })}
      </nav>
    </>
  );
}
export default App;
