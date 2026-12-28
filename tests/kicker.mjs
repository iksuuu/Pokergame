import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 820 } });
    p.setDefaultTimeout(5000);
    await p.goto("http://127.0.0.1:3001/?demo=kicker");
    await p.click("#showAll");
    await p.waitForTimeout(930);
    assert.match(
      await p.locator(".champion .why").innerText(),
      /Milo 的 J > 你和 Ace 的 9/,
    );
    await p.screenshot({ path: "/tmp/kick" + width + ".png" });
    await p.click("#victory");
    await p.waitForTimeout(1750);
    await p.screenshot({ path: "/tmp/kickAfter" + width + ".png" });
    await p.click("#outcome");
    assert.match(await p.locator(".explain").innerText(), /Leo、Luna 已弃牌/);
    await p.close();
  }
} finally {
  await browser.close();
}
