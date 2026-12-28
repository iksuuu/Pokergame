import { chromium } from "playwright";
import assert from "node:assert/strict";
if (process.env.TEST_PUBLIC_LINK !== "yes")
  throw Error(
    "Set TEST_PUBLIC_LINK=yes to temporarily expose the running game",
  );
const local = "http://127.0.0.1:3001";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
let started = false;
const a = await browser.newPage({
  permissions: ["clipboard-read", "clipboard-write"],
});
const b = await browser.newPage({ viewport: { width: 390, height: 844 } });
try {
  await a.goto(local);
  await a.waitForSelector("#publicStart");
  assert.equal(await a.locator("#publicStart").innerText(), "开启公网联机");
  assert.equal((await a.request.post(local + "/local/share")).status(), 403);
  await a.click("#publicStart");
  started = true;
  await a.waitForFunction(
    () =>
      !document.querySelector("#publicCopy").hidden ||
      (document.querySelector("#publicStart").innerText === "开启公网联机" &&
        document.querySelector("#publicPlay small").innerText.includes("重试")),
    null,
    { timeout: 31 * 60_000 },
  );
  console.log(await a.locator("#publicPlay small").innerText());
  await a.click("#publicCopy", { timeout: 3000 });
  const url = await a.evaluate(() => navigator.clipboard.readText());
  assert.match(url, /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/);
  assert.equal(
    (
      await a.request.get(url + "/local/share", {
        headers: { "X-River-Control": "1" },
      })
    ).status(),
    404,
  );
  await a.screenshot({ path: "/tmp/share.png" });
  await a.click("#multi");
  await a.fill("#name", "Host");
  await a.click("#create");
  await a.click("#copy");
  await a.waitForFunction(() =>
    document.querySelector("#copy").textContent.includes("已复制"),
  );
  const invite = await a.evaluate(() => navigator.clipboard.readText());
  assert.equal(invite, url + new URL(a.url()).search.replace("?", "/?"));
  await b.goto(invite);
  assert.equal(await b.locator("#publicStart").isVisible(), false);
  await b.fill("#name", "Friend");
  await b.click("#join");
  await a.click("#start");
  await a.click("#call");
  await b.click("#call");
  await a.waitForSelector(".board .face");
  await b.waitForSelector(".board .face");
  a.on("dialog", (d) => d.accept());
  await a.click("#homeButton");
  await a.click("#publicStart");
  await a.waitForSelector("#publicCopy", { state: "hidden" });
  started = false;
  console.log(
    "Passed: verified HTTPS URL, copied invitation, isolated controls, shared room, flop, stop",
  );
} finally {
  if (started)
    await a.request.delete(local + "/local/share", {
      headers: { Origin: local, "X-River-Control": "1" },
    });
  await browser.close();
}
