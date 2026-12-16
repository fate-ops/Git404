import { expect, test } from "@playwright/test";
test("local demo: create, persist session, edit, star, quote and inspect layouts", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", async (r) => {
    if (!r.ok() && r.url().endsWith("/api"))
      console.log("API error", r.status(), await r.text().catch(() => ""));
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-demo", "true");
  const name = "check-" + Date.now();
  await page.getByRole("link", { name: "Create repository" }).last().click();
  await page.getByLabel("Repository name").fill(name);
  await page.getByLabel("Description").fill("Testing a public workspace");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "hello.ts",
      mimeType: "text/plain",
      buffer: Buffer.from("export const answer = 41"),
    });
  await page.getByRole("button", { name: "Create repository" }).click();
  await page.getByText("I saved my key").click();
  await expect(page.getByText("hello.ts", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  const url = page.url();
  const guest = await browser.newPage();
  await guest.goto(url);
  await expect(guest.getByText("hello.ts", { exact: true })).toBeVisible();
  await expect(guest.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await guest.close();
  await page.getByRole("button", { name: "Star", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unstar" })).toBeVisible();
  await page.getByText("hello.ts", { exact: true }).click();
  await page.getByText("Edit", { exact: true }).click();
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" + 1");
  await page.getByText("Commit changes", { exact: true }).click();
  await expect(page.getByText("Update hello.ts").first()).toBeVisible();
  await page.locator(".tabs").getByText("Discussions").click();
  await page.getByLabel("Title").fill("A new thread");
  await page.locator("textarea").fill("Check this file");
  await page.getByRole("button", { name: "Create discussion" }).click();
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.locator("textarea").pressSequentially("Thanks");
  await page.getByRole("button", { name: "Post reply" }).click();
  await expect(page.locator('a[href^="#comment-"]')).toBeVisible();
  await page.goto("/mine");
  await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
  await page.goto(url + "/settings");
  await page.getByRole("button", { name: "Delete repository" }).click();
  await page.locator('input[name="confirm"]').fill(name);
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await page.waitForURL("**/mine");
  await page.goto("/");
  await expect(page.locator(".skeleton")).toHaveCount(0);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.screenshot({ path: ".local/home-" + width + ".png" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  expect(errors).toEqual([]);
});
