import { existsSync } from "node:fs";
import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import type { Express } from "express";
import { randomUUID } from "node:crypto";

type Phase = "off" | "starting" | "online" | "failed";
export function tunnelControl(
  app: Express,
  port: number,
  publicPort: number,
  probe: string,
) {
  let phase: Phase = "off",
    url = "",
    error = "",
    processRef: ChildProcess | undefined;
  let timer: NodeJS.Timeout | undefined;
  let startedAt = 0;
  function stop(reason = "") {
    const child = processRef;
    processRef = undefined;
    clearTimeout(timer);
    url = "";
    error = reason;
    phase = reason ? "failed" : "off";
    if (child && child.exitCode === null) {
      child.kill("SIGTERM");
      setTimeout(() => {
        if (child.exitCode === null && !child.signalCode) child.kill("SIGKILL");
      }, 3000).unref();
    }
  }
  function start() {
    if (processRef) return;
    phase = "starting";
    startedAt = Date.now();
    error = "";
    const bin =
      process.env.CLOUDFLARED_BIN ||
      (existsSync("./.tools.local/cloudflared")
        ? "./.tools.local/cloudflared"
        : "cloudflared");
    const child = (processRef = spawn(
      bin,
      [
        "tunnel",
        "--no-autoupdate",
        "--protocol",
        "http2",
        "--url",
        "http://127.0.0.1:" + publicPort,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    ));
    const fail = (reason: string) => {
      if (processRef === child) stop(reason);
    };
    child.on("error", () =>
      fail("无法运行 cloudflared，请检查安装路径后重试。"),
    );
    child.on("exit", () => fail("公网连接已结束，请重新开启。"));
    timer = setTimeout(
      () => fail("公网连接超时，请检查网络后重试。"),
      30 * 60_000,
    );
    let address = "",
      registered = false,
      checking = false,
      misses = 0;
    async function check() {
      if (processRef !== child) return;
      let valid = false;
      try {
        const res = await fetch(address + "/health?check=" + randomUUID(), {
          signal: AbortSignal.timeout(4500),
          redirect: "error",
        });
        valid = res.ok && res.headers.get("x-river-instance") === probe;
        await res.body?.cancel();
      } catch {}
      if (processRef !== child) return;
      if (valid) {
        phase = "online";
        url = address;
        misses = 0;
        clearTimeout(timer);
      } else if (phase === "online" && ++misses >= 3) {
        fail("链接已失效，请重新开启并分享新链接。");
        return;
      }
      setTimeout(
        check,
        phase === "online"
          ? 30000
          : Date.now() - startedAt > 30000
            ? 10000
            : 3000,
      ).unref();
    }
    for (const input of [child.stderr, child.stdout]) {
      createInterface({ input }).on("line", (line) => {
        if (processRef !== child) return;
        const match = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i);
        if (match) address = match[0];
        if (line.includes("Registered tunnel connection")) registered = true;
        if (line.includes("Tunnel not found"))
          return fail("临时链接已失效，请重新开启。");
        if (address && registered && !checking) {
          checking = true;
          setTimeout(check, 3500).unref();
        }
      });
    }
  }
  process.once("exit", () => processRef?.kill());
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      stop();
      process.exit(0);
    });
  // This router is never mounted on the HTTP listener exposed to Cloudflare.
  app.all("/local/share", (req, res) => {
    const host = req.headers.host;
    if (
      !["127.0.0.1:" + port, "localhost:" + port].includes(host || "") ||
      req.socket.remoteAddress !== "127.0.0.1" ||
      req.get("X-River-Control") !== "1" ||
      (req.method !== "GET" && req.headers.origin !== "http://" + host)
    ) {
      res.sendStatus(403);
      return;
    }
    if (req.method === "POST") start();
    else if (req.method === "DELETE") stop();
    else if (req.method !== "GET") {
      res.sendStatus(405);
      return;
    }
    res
      .set("Cache-Control", "no-store")
      .json({
        phase,
        url,
        error,
        elapsed: Math.floor((Date.now() - startedAt) / 1000),
      });
  });
}
