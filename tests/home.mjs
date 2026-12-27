import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [1280, 390]) {
    const c = await browser.newContext({ viewport: { width, height: 820 } });
    const p = await c.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(4500);
    await p.goto("http://127.0.0.1:3001/");
    await p.waitForSelector("#solo");
    await p.screenshot({ path: "/tmp/home" + width + ".png" });
    await p.evaluate(() => (window.sameDocument = true));
    await p.click("#solo");
    await p.waitForSelector(".seat.hero");
    await p.click("#homeButton");
    await p.click("#multi");
    await p.fill("#name", "测试玩家");
    await p.click("#create");
    await p.waitForSelector("#copy");
    p.on("dialog", (d) => d.accept());
    await p.click("#leave");
    await p.click("#testPanel");
    await p.click("#panelView #create");
    await p.waitForSelector("#panelView article.active");
    await p.click("#panelView #panelHome");
    await p.click("#multi");
    await p.click('dialog button:has-text("本地多人测试")');
    await p.click("#panelHome");
    await p.waitForSelector("#solo");
    assert.ok(await p.evaluate(() => window.sameDocument));
    assert.equal(c.pages().length, 1);
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await c.close();
  }
} finally {
  await browser.close();
}
