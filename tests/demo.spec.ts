import { test, expect } from "@playwright/test";
test("申請・承認・改訂・本人確認が連動する", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("main")
    .getByRole("button", { name: "希望休申請" })
    .click();
  await page.getByRole("button", { name: "申請する", exact: true }).click();
  await page.getByRole("button", { name: "申請する", exact: true }).click();
  await expect(page.locator(".request")).toHaveCount(1);
  await page.getByLabel("デモ利用者").selectOption("9");
  await page.goto("/#requests");
  const row = page.locator(".request").filter({ hasText: "職員A" });
  await row.getByRole("button", { name: "承認", exact: true }).click();
  await page.getByLabel("デモ利用者").selectOption("0");
  await page.goto("/#history");
  await expect(page.locator(".request")).toContainText("承認");
  await page.getByLabel("デモ利用者").selectOption("9");
  await page.goto("/#publish");
  await page.getByLabel("変更理由").fill("全体の勤務時間調整");
  await page.getByRole("button", { name: "改訂版を公開する" }).click();
  await page.getByLabel("デモ利用者").selectOption("0");
  await page.goto("/#changes");
  await page
    .getByRole("button", { name: "内容を確認しました" })
    .first()
    .click();
  await page.reload();
  await expect(page.locator("main .card").first()).toContainText("確認済み");
  await page.getByLabel("デモ利用者").selectOption("9");
  await page.goto("/#changes");
  await expect(
    page.locator(".ack-list").first().locator(".row").first(),
  ).toContainText("確認済み");
  await page.goto("/#publish");
  await page.getByLabel("変更理由").fill("再調整");
  await page.getByRole("button", { name: "改訂版を公開する" }).click();
  await page.goto("/#changes");
  await expect(
    page.locator(".ack-list").first().locator(".row").first(),
  ).toContainText("未確認");
});
test("空状態・権限外URL・通信断・保存障害", async ({ page, context }) => {
  await page.goto("/#history");
  await expect(page.getByText("申請はまだありません。")).toBeVisible();
  await page.goto("/#admin");
  await expect(
    page.getByRole("heading", { name: "管理者権限が必要です" }),
  ).toBeVisible();
  await page.goto("/#leave");
  await context.setOffline(true);
  await expect(page.getByRole("alert")).toContainText("オフライン");
  await expect(
    page.getByRole("button", { name: "申請する", exact: true }),
  ).toBeDisabled();
  await context.setOffline(false);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error("保存領域が不足しています");
    };
  });
  await page.getByRole("button", { name: "申請する", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("保存領域");
  await expect(page.locator(".request")).toHaveCount(0);
});
test("職員無効化と当番変更", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("デモ利用者").selectOption("9");
  await page.goto("/#oncall");
  await page.getByLabel("担当者").selectOption("0");
  await page.getByRole("button", { name: "当番を保存" }).click();
  await page.getByLabel("デモ利用者").selectOption("0");
  await expect(page.locator(".oncall-card")).toContainText("職員A");
  await page.getByLabel("デモ利用者").selectOption("9");
  await page.goto("/#staff");
  await page
    .locator(".row")
    .filter({ hasText: "職員A" })
    .getByRole("button", { name: "無効化", exact: true })
    .click();
  await page.getByLabel("デモ利用者").selectOption("0");
  await expect(
    page.getByRole("heading", { name: "このアカウントは無効です" }),
  ).toBeVisible();
});
test("全画面に横はみ出しとJSエラーがない", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.screenshot({
    path: `test-results/home-${info.project.name}.png`,
    fullPage: true,
  });
  for (const p of [
    "home",
    "today",
    "shift",
    "leave",
    "absence",
    "changes",
    "oncall",
    "history",
  ]) {
    await page.goto("/#" + p);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByLabel("デモ利用者").selectOption("9");
  for (const p of ["admin", "requests", "publish", "staff"]) {
    await page.goto("/#" + p);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
