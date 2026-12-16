import { test, expect, type Page } from "@playwright/test";
test("mobile fork and cross-browser recovery", async ({ page, browser }) => {
  const errors: string[] = [];
  const watch = (p: Page) => {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
  };
  watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/new");
  await expect(page.locator("html")).toHaveAttribute("data-demo", "true");
  const name = "mobile-" + Date.now();
  await page.getByLabel("Repository name").fill(name);
  await page.getByLabel("Display name").fill("ct");
  await page.getByLabel("Initialize with .gitignore").check();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: ".local/create-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Create repository" }).click();
  const key = await page.locator("dialog code").innerText();
  const enter = async (p: Page) => {
    await p.getByText("I saved my key").click();
    await expect(p.getByText(".gitignore", { exact: true })).toBeVisible();
  };
  await enter(page);
  const id = page.url().split("/").pop()!;
  await page.screenshot({ path: ".local/repo-mobile.png", fullPage: true });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "Branches" }).click();
  await page.getByLabel("New branch").fill("work");
  await page.getByRole("button", { name: "Create branch" }).click();
  await expect(page.getByRole("combobox", { name: "Branch" })).toHaveValue(
    "work",
  );
  const other = await browser.newPage();
  watch(other);
  await other.goto("/mine");
  await other.getByRole("button", { name: "Recover access" }).click();
  await other.getByLabel("Repository number").fill(id);
  await other.getByLabel("Management key").fill(key);
  await other.getByRole("checkbox").check();
  await other.getByRole("button", { name: "Transfer ownership" }).click();
  await expect(other.locator("dialog code")).toBeVisible();
  expect((await other.locator("dialog code").innerText()) === key).toBe(false);
  await enter(other);
  await page.reload();
  await expect(page.getByText(".gitignore", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await page.getByRole("button", { name: /Fork 0/ }).click();
  await page.getByLabel("Repository name").fill(name + "-copy");
  await page.getByRole("button", { name: "Create fork" }).click();
  await enter(page);
  const erase = async (p: Page, n: string) => {
    await p.getByRole("link", { name: "Settings" }).click();
    await p.getByRole("button", { name: "Delete repository" }).click();
    await p.locator('input[name="confirm"]').fill(n);
    await p.getByRole("button", { name: "Confirm deletion" }).click();
    await p.waitForURL("**/mine");
  };
  await erase(other, name);
  await page.reload();
  const result = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP" }).click();
  expect((await result).suggestedFilename()).toContain(name + "-copy");
  await erase(page, name + "-copy");
  await other.close();
  expect(errors).toEqual([]);
});
