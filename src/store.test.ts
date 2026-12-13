import { describe, it, expect } from "vitest";
import { change, seed, TODAY, type Request } from "./store";
const request: Request = {
  id: "test",
  staffId: "0",
  type: "希望休",
  date: TODAY,
  time: "午前",
  note: "",
  contact: "",
  status: "申請中",
};
describe("梅プランの状態遷移", () => {
  it("本人申請→管理者承認・監査", () => {
    let s = change(seed(), "0", { type: "request", request });
    s = change(s, "9", { type: "decision", id: "test", status: "承認" });
    expect(s.requests[0].status).toBe("承認");
    expect(s.audit).toHaveLength(2);
  });
  it("同じ申請IDの二重送信を無視", () => {
    const s = change(seed(), "0", { type: "request", request });
    expect(change(s, "0", { type: "request", request })).toBe(s);
  });
  it("再改訂で旧確認を流用しない", () => {
    let s = change(seed(), "0", { type: "ack", version: 1 });
    s = change(s, "9", {
      type: "publish",
      after: "09:00–17:00",
      reason: "調整",
    });
    expect(s.publications[0].ack["0"]).toBeTruthy();
    expect(s.publications[1].ack).toEqual({});
    s = change(s, "0", { type: "ack", version: 2 });
    expect(s.publications[1].ack["0"]).toBeTruthy();
  });
  it("職員の管理操作と他人の申請を拒否", () => {
    expect(() =>
      change(seed(), "0", {
        type: "publish",
        after: "09:00–17:00",
        reason: "調整",
      }),
    ).toThrow("管理者権限");
    expect(() => change(seed(), "1", { type: "request", request })).toThrow(
      "本人",
    );
  });
  it("無効化後は確認も申請も拒否", () => {
    const s = change(seed(), "9", { type: "toggle", id: "0" });
    expect(() => change(s, "0", { type: "request", request })).toThrow(
      "利用できません",
    );
    expect(() => change(s, "0", { type: "ack", version: 1 })).toThrow();
  });
  it("招待者は照合後のみ利用できる", () => {
    let s = change(seed(), "9", { type: "invite", name: "職員K" });
    const id = s.staff.at(-1)!.id;
    expect(() => change(s, id, { type: "ack", version: 1 })).toThrow();
    s = change(s, "9", { type: "activate", id });
    s = change(s, "9", {
      type: "publish",
      after: "09:00–17:00",
      reason: "調整",
    });
    expect(s.publications.at(-1)!.recipients).toContain(id);
  });
  it("承認済みの二重処理を拒否", () => {
    const s = change(seed(), "9", {
      type: "decision",
      id: "seed1",
      status: "却下",
    });
    expect(() =>
      change(s, "9", { type: "decision", id: "seed1", status: "承認" }),
    ).toThrow("処理済み");
  });
  it("当番変更を保持し無効職員は割当不可", () => {
    let s = change(seed(), "9", { type: "oncall", date: TODAY, staffId: "0" });
    expect(s.onCall[TODAY]).toBe("0");
    s = change(s, "9", { type: "toggle", id: "0" });
    expect(() =>
      change(s, "9", { type: "oncall", date: TODAY, staffId: "0" }),
    ).toThrow();
  });
});
