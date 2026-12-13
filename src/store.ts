export type Staff = {
  id: string;
  name: string;
  active: boolean;
  role: "staff" | "admin";
  invited?: boolean;
};
export type Request = {
  id: string;
  staffId: string;
  type: string;
  date: string;
  time: string;
  note: string;
  contact: string;
  status: string;
};
export type Publication = {
  version: number;
  before: string;
  after: string;
  reason: string;
  at: string;
  recipients: string[];
  ack: Record<string, string>;
};
export type State = {
  staff: Staff[];
  requests: Request[];
  publications: Publication[];
  onCall: Record<string, string>;
  audit: string[];
};
export const TODAY = "2026-12-14";
export const KEY = "hanamizuki-demo-v1";
export function seed(): State {
  return {
    staff: Array.from({ length: 10 }, (_, i) => ({
      id: String(i),
      name: `職員${String.fromCharCode(65 + i)}`,
      active: true,
      role: i === 9 ? "admin" : "staff",
    })),
    requests: [
      {
        id: "seed1",
        staffId: "1",
        type: "希望休",
        date: "2026-12-22",
        time: "終日",
        note: "",
        contact: "連絡可能",
        status: "申請中",
      },
      {
        id: "seed2",
        staffId: "2",
        type: "欠勤",
        date: TODAY,
        time: "終日",
        note: "",
        contact: "連絡可能",
        status: "申請中",
      },
    ],
    publications: [
      {
        version: 1,
        before: "9:00–17:00",
        after: "9:00–17:30",
        reason: "勤務時間の調整",
        at: "2026-12-13T09:00:00.000Z",
        recipients: Array.from({ length: 10 }, (_, i) => String(i)),
        ack: {
          "1": "2026-12-13T10:00:00.000Z",
          "2": "2026-12-13T10:00:00.000Z",
          "3": "2026-12-13T10:00:00.000Z",
          "4": "2026-12-13T10:00:00.000Z",
          "5": "2026-12-13T10:00:00.000Z",
          "6": "2026-12-13T10:00:00.000Z",
          "7": "2026-12-13T10:00:00.000Z",
          "8": "2026-12-13T10:00:00.000Z",
        },
      },
    ],
    onCall: {
      [TODAY]: "3",
      "2026-12-15": "0",
      "2026-12-16": "1",
      "2026-12-17": "4",
      "2026-12-18": "2",
    },
    audit: [],
  };
}
export type Action =
  | { type: "request"; request: Request }
  | { type: "decision"; id: string; status: string }
  | { type: "publish"; after: string; reason: string }
  | { type: "ack"; version: number }
  | { type: "toggle"; id: string }
  | { type: "invite"; name: string }
  | { type: "activate"; id: string }
  | { type: "oncall"; date: string; staffId: string };
export function change(s: State, actor: string, a: Action): State {
  const user = s.staff.find((x) => x.id === actor);
  if (!user?.active || user.invited)
    throw Error("この職員は利用できません。管理者に確認してください。");
  if (!["request", "ack"].includes(a.type) && user.role !== "admin")
    throw Error("管理者権限が必要です。");
  const n = structuredClone(s);
  if (a.type === "request") {
    if (a.request.staffId !== actor)
      throw Error("本人の申請のみ送信できます。");
    if (n.requests.some((x) => x.id === a.request.id)) return s;
    if (!a.request.date || !a.request.time)
      throw Error("日付と時間帯を入力してください。");
    n.requests.unshift(a.request);
  }
  if (a.type === "decision") {
    const r = n.requests.find((x) => x.id === a.id);
    if (!r || r.status !== "申請中")
      throw Error("処理済みです。最新状態をご確認ください。");
    r.status = a.status;
  }
  if (a.type === "publish") {
    const times = a.after.split("–");
    if (
      times.length !== 2 ||
      !times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) ||
      times[0] >= times[1]
    )
      throw Error("終了時刻は開始時刻より後にしてください。");
    if (!a.after.trim() || !a.reason.trim())
      throw Error("勤務時間と変更理由を入力してください。");
    n.publications.push({
      version: n.publications.at(-1)!.version + 1,
      before: n.publications.at(-1)!.after,
      after: a.after,
      reason: a.reason,
      at: new Date().toISOString(),
      recipients: n.staff
        .filter((x) => x.active && !x.invited)
        .map((x) => x.id),
      ack: {},
    });
  }
  if (a.type === "ack") {
    const p = n.publications.find((x) => x.version === a.version);
    if (!p || !p.recipients.includes(actor))
      throw Error("確認対象ではありません。");
    if (p.ack[actor]) return s;
    p.ack[actor] = new Date().toISOString();
  }
  if (a.type === "toggle") {
    if (a.id === actor) throw Error("自分自身は無効化できません。");
    const t = n.staff.find((x) => x.id === a.id)!;
    t.active = !t.active;
  }
  if (a.type === "invite") {
    if (!a.name.trim()) throw Error("表示名を入力してください。");
    n.staff.push({
      id: crypto.randomUUID(),
      name: a.name.trim(),
      active: true,
      role: "staff",
      invited: true,
    });
  }
  if (a.type === "activate") {
    const t = n.staff.find((x) => x.id === a.id)!;
    t.invited = false;
  }
  if (a.type === "oncall") {
    if (
      !a.date ||
      !n.staff.some((x) => x.id === a.staffId && x.active && !x.invited)
    )
      throw Error("有効な担当者と日付を指定してください。");
    n.onCall[a.date] = a.staffId;
  }
  n.audit.unshift(`${new Date().toISOString()} / ${user.name} / ${a.type}`);
  return n;
}
