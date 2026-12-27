import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 850 },
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3001/panel.html");
  for (const n of [2, 3, 4, 5, 6]) {
    await page.click('[data-count="' + n + '"]');
    await page.click("#create");
    await page.waitForSelector(".active");
    assert.equal(await page.locator("article").count(), n);
    assert.equal(await page.locator(".pair .face").count(), n * 2);
    assert.equal(await page.locator("article.active").count(), 1);
    await page.click("#hide");
    assert.equal(await page.locator(".face").count(), 0);
    await page.click("#hide");
    await page.click(".active [data-do=raise]");
    await page.fill("#amount", "80");
    await page.click("dialog .gold");
    await page.waitForSelector(".active [data-do=call]:enabled");
    if (n === 6) {
      await page.screenshot({ path: "/tmp/panel6.png", fullPage: true });
      await page.click('[data-id="0"] [data-do=network]');
      await page.waitForSelector("text=已断线", {
        state: "visible",
        timeout: 2000,
      });
      assert.equal(await page.locator(".active").count(), 0);
      await page.click('[data-id="0"] [data-do=network]');
      await page.waitForSelector(".active");
    }
    for (let i = 1; i < n; i++) await page.click(".active [data-do=fold]");
    await page.click("#next");
    await page.waitForSelector(".active");
    assert.match(await page.locator("#status").innerText(), /第 2 局/);
    await page.click("#close");
    console.log(n + " players passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
