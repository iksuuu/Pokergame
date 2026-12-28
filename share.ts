type State = {
  phase: "off" | "starting" | "online" | "failed";
  url: string;
  error: string;
  elapsed: number;
};
export async function copyLink(link: string, button: HTMLElement) {
  try {
    await navigator.clipboard.writeText(link);
    const label = (button.dataset.label ??= button.textContent || "复制链接");
    button.textContent = "已复制 ✓";
    setTimeout(() => {
      if (button.textContent === "已复制 ✓") button.textContent = label;
    }, 1800);
  } catch {
    window.prompt("复制链接", link);
  }
}
export function shareControl(local: boolean) {
  const box = document.querySelector<HTMLElement>("#publicPlay")!;
  const start = box.querySelector<HTMLButtonElement>("#publicStart")!;
  const copy = box.querySelector<HTMLButtonElement>("#publicCopy")!;
  const field = box.querySelector<HTMLInputElement>("input")!;
  const info = box.querySelector<HTMLElement>("small")!;
  let phase: State["phase"] = "off",
    url = "",
    serial = 0,
    timer = 0;
  async function sync(method = "GET") {
    const ticket = ++serial;
    clearTimeout(timer);
    if (method !== "GET") start.disabled = true;
    try {
      const res = await fetch("/local/share", {
        method,
        headers: { "X-River-Control": "1" },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (ticket !== serial) return;
      if (res.status === 404 || res.status === 403) {
        box.hidden = true;
        return;
      }
      if (!res.ok) throw Error();
      const state: State = await res.json();
      if (ticket !== serial) return;
      phase = state.phase;
      url = state.url;
      box.hidden = false;
      field.hidden = copy.hidden = !url;
      field.value = url;
      start.textContent =
        phase === "starting" ? "取消开启" : url ? "关闭公网" : "开启公网联机";
      info.textContent =
        state.error ||
        (phase === "starting"
          ? state.elapsed >= 20
            ? `等待域名生效 · 已等 ${Math.floor(state.elapsed / 60)} 分 ${state.elapsed % 60} 秒。正在自动验证，请勿重复开启。`
            : "正在连接 Cloudflare 并验证公网链接…"
          : url
            ? "临时链接已就绪 · 创建好友房后可复制专属邀请链接"
            : "生成临时 HTTPS 链接，持链接者可访问游戏。请保持电脑在线。");
    } catch {
      if (ticket !== serial) return;
      phase = "failed";
      url = "";
      field.hidden = copy.hidden = true;
      info.textContent = "无法连接本地服务，请检查游戏服务是否正在运行。";
      start.textContent = "重新检查";
    } finally {
      if (ticket === serial) {
        start.disabled = false;
        timer = window.setTimeout(
          () => sync(),
          phase === "starting" ? 800 : 10000,
        );
      }
    }
  }
  start.onclick = () => {
    if (start.textContent === "重新检查") {
      void sync();
      return;
    }
    if (url && !confirm("关闭公网会断开朋友的连接，确定关闭吗？")) return;
    void sync(phase === "starting" || url ? "DELETE" : "POST");
  };
  copy.onclick = () => copyLink(url, copy);
  field.onclick = () => field.select();
  if (local) void sync();
  return async (room: string, button: HTMLElement) => {
    if (local && !url) await sync();
    if (local && !url && phase !== "off") {
      window.alert("公网链接尚未就绪，请等待连接完成，或返回首页重新开启。");
      return;
    }
    await copyLink((url || location.origin) + "/?room=" + room, button);
  };
}
