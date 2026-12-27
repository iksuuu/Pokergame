import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const open = async (width, height) => {
    const p = await browser.newPage({ viewport: { width, height } });
    p.on("pageerror", console.error);
    await p.goto("http://localhost:3001");
    await p.waitForTimeout(620);
    await p.screenshot({ path: "/tmp/p" + width + ".png" });
    return p;
  };
  const a = await open(1280, 800),
    b = await open(390, 844);
  await a.goto("http://127.0.0.1:3001/?demo=raise");
  await a.waitForSelector(".raise-flash");
  assert.match(await a.locator(".raise-flash").innerText(), /Ace.*加注至 120/s);
  await a.waitForTimeout(740);
  assert.ok((await a.locator(".stake").count()) > 0);
  await a.screenshot({ path: "/tmp/stake.png" });
  await a.goto("http://127.0.0.1:3001/?demo=ace");
  await a.waitForSelector("#victory");
  assert.match(
    await a.locator(".champion").innerText(),
    /Ace 获胜.*一对 A.*赢得 80/s,
  );
  assert.equal(await a.locator(".seat .face").count(), 4);
  await a.click("#showAll");
  assert.equal(await a.locator(".show-cards .face").count(), 10);
  await a.waitForTimeout(1100);
  await a.screenshot({ path: "/tmp/ace.png" });
  await a.waitForSelector("#victory", { state: "detached" });
  await a.waitForSelector(".award");
  await a.waitForTimeout(1750);
  await a.screenshot({ path: "/tmp/aceAfter.png" });
  assert.equal(await a.locator(".seat .face").count(), 10);
  await a.click("#showAll");
  assert.equal(await a.locator(".seat .face").count(), 4);
  await a.click("#showAll");
  await a.click("#replay");
  await a.waitForSelector("#victory");
  await a.click("#next");
  await a.click("#raise");
  await a.click("#close");
  assert.equal(await a.locator(".seat .face").count(), 2);
  await a.click("#friends");
  await a.fill("#name", "Milo");
  await a.click("#create");
  await a.waitForURL(/room=/);
  await b.goto(a.url());
  await b.waitForSelector("#invitation");
  assert.equal(await b.locator("#create, #code").count(), 0);
  assert.ok(
    (await b.locator("dialog h2").innerText()).includes(
      new URL(a.url()).searchParams.get("room"),
    ),
  );
  await b.fill("#name", "访客");
  await b.click("#join");
  await a.getByText(/访客/).first().waitFor();
  await a.click("#start");
  await a.click("#raise");
  await a.fill("#amount", "80");
  await a.click("#ok");
  await b.waitForSelector(".leader");
  assert.match(await b.locator(".leader").innerText(), /Milo.*加注至 80/s);
  await b.waitForTimeout(700);
  await b.screenshot({ path: "/tmp/raise.png" });
  await b.click("#call");
  await a.waitForSelector(".board .face");
  await b.reload();
  await b.waitForSelector(".board .face");
  assert.equal(await b.locator(".seat:not(.hero) .face").count(), 0);
  await a.waitForTimeout(600);
  await a.screenshot({ path: "/tmp/flop.png" });
  await b.click("#fold");
  await a.waitForSelector("#outcome");
  assert.equal(
    await a.locator("#showAll,.show-cards,.seat:not(.hero) .face").count(),
    0,
  );
  await a.waitForTimeout(1150);
  await a.screenshot({ path: "/tmp/win.png" });
  await b.screenshot({ path: "/tmp/winMobile.png" });
  await a.click("#outcome");
  assert.match(await a.locator(".paid").innerText(), /净赢 80/);
  await a.click("#close");
  await a.click("#next");
  await a.getByText("第 2 局", { exact: false }).first().waitFor();
  await b.click("#call");
  await a.click("#call");
  for (let i = 0; i < 3; i++) {
    await a.click("#call");
    await b.click("#call");
  }
  await a.waitForSelector("#outcome");
  assert.ok((await a.locator(".best").count()) >= 5);
  await a.waitForTimeout(1250);
  await a.screenshot({ path: "/tmp/showdown.png" });
  console.log("Passed: invite, flop, reload, fold and next hand");
} finally {
  await browser.close();
}
