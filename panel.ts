import css from "./panel.css?inline";
import template from "./panel-view.html?raw";
import { io, type Socket } from "socket.io-client";
import { avatar } from "./art";
import { limits, stage } from "./services/gameEngine";
import { evaluateHand } from "./services/pokerLogic";
import type { Card, Game, Move } from "./types";

export function mountPanel(host: HTMLElement, home: () => void) {
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = "<style>" + css + "</style>" + template;
  const get = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const grid = get("#grid"),
    dialog = get<HTMLDialogElement>("dialog");
  type Snapshot = {
    id: number;
    token: string;
    code: string;
    names: string[];
    offline?: string;
    game?: Game;
  };
  type Client = { socket: Socket; state?: Snapshot; connected: boolean };
  const clients: Client[] = [];
  let count = 4,
    code = "",
    started = false,
    conceal = false,
    sending = false,
    timeout = 0;
  const name = (id: number) => "玩家 " + (id + 1);
  const num = (n: number) => n.toLocaleString("en-US");
  function card(c?: Card, back = false) {
    if (!c) return back ? '<i class="back"></i>' : "<i></i>";
    const suit = { hearts: "♥", diamonds: "♦", clubs: "♣", spades: "♠" }[
      c.suit
    ];
    return (
      '<i class="face ' +
      ("♥♦".includes(suit) ? "red" : "") +
      '" data-rank="' +
      c.rank +
      '"><small>' +
      suit +
      "</small></i>"
    );
  }
  function reset(reason = "选择人数后点击建房，所有玩家会自动入座并发牌。") {
    clearTimeout(timeout);
    dialog.close();
    const connected = clients.find((c) => c.connected);
    connected?.socket.emit("leave");
    for (const c of clients) {
      c.socket.removeAllListeners();
      c.socket.disconnect();
    }
    clients.length = 0;
    code = "";
    started = false;
    sending = false;
    conceal = false;
    render();
    get("#status").textContent = reason;
  }
  function join(i: number) {
    const socket = io({ forceNew: true, reconnectionAttempts: 5 });
    const c: Client = { socket, connected: false };
    clients.push(c);
    socket.on("connect", () =>
      socket.emit("enter", { name: name(i), code, token: c.state?.token }),
    );
    socket.on("disconnect", () => {
      c.connected = false;
      dialog.close();
      sending = false;
      render();
    });
    socket.on("closed", (msg) => reset(String(msg) + "，请重新建房。"));
    socket.on("connect_error", () => {
      if (!started) reset("无法连接本地好友房服务，请检查服务后重试。");
    });
    socket.on("room", (state: Snapshot) => {
      if (
        state.id !== i ||
        state.names.some((v, j) => v !== name(j)) ||
        state.names.length > count
      ) {
        reset("座位与测试人数不符，请重新建房。");
        return;
      }
      c.state = state;
      c.connected = true;
      code = state.code;
      if (state.offline) dialog.close();
      if (!started && clients.length === i + 1 && !state.offline) {
        if (i + 1 < count) join(i + 1);
        else {
          started = true;
          clients[0].socket.emit("start");
        }
      }
      if (state.game) {
        clearTimeout(timeout);
        if (i === 0) sending = false;
        if (
          !state.game.done &&
          state.game.players.some((p, j) => j !== i && p.cards.length)
        ) {
          reset("检测到其他玩家的底牌提前公开，已停止测试。");
          return;
        }
      }
      render();
    });
  }
  function ready() {
    const host = clients[0]?.state?.game;
    return (
      !!host &&
      !sending &&
      clients.length === count &&
      clients.every(
        (c) =>
          c.connected &&
          !c.state?.offline &&
          c.state?.game?.hand === host.hand &&
          c.state?.game?.actions.length === host.actions.length,
      )
    );
  }
  function move(id: number, m: Move) {
    if (!ready() || clients[id].state?.game?.turn !== id) return;
    sending = true;
    clients[id].socket.emit("move", m);
    render();
  }
  function raise(i: number) {
    const g = clients[i].state!.game!;
    const { min, max } = limits(g, g.players[i]);
    const a = get<HTMLInputElement>("#amount"),
      r = get<HTMLInputElement>("#range");
    for (const x of [a, r]) {
      x.min = String(min);
      x.max = String(max);
      x.value = String(min);
    }
    get("h2").textContent = name(i) + (g.price ? " · 加注至" : " · 下注");
    a.oninput = () => (r.value = a.value);
    r.oninput = () => (a.value = r.value);
    get("#min").onclick = () => (a.value = r.value = String(min));
    get("#max").onclick = () => (a.value = r.value = String(max));
    get("#cancel").onclick = () => dialog.close();
    get("form").onsubmit = (e) => {
      e.preventDefault();
      dialog.close();
      move(i, Number(a.value));
    };
    dialog.showModal();
    a.select();
  }
  function render() {
    const busy = clients.length > 0,
      g = clients[0]?.state?.game,
      live = ready();
    const off = clients.findIndex((c) => !c.connected);
    get("#counts").innerHTML = [2, 3, 4, 5, 6]
      .map(
        (n) =>
          '<button data-count="' +
          n +
          '" aria-pressed="' +
          (count === n) +
          '" ' +
          (busy ? "disabled" : "") +
          ">" +
          n +
          " 人</button>",
      )
      .join("");
    get("#create").hidden = busy;
    get("#close").hidden = !busy;
    get("#hide").hidden = !g;
    get("#hide").textContent = conceal ? "显示底牌" : "隐藏底牌";
    get("#next").hidden = !(live && g?.done);
    get("#room").textContent = code
      ? "房间 " +
        code +
        "　·　" +
        clients.filter((c) => c.connected).length +
        "/" +
        count +
        " 在线"
      : "本地好友房";
    get("#status").textContent = !g
      ? "正在自动入座…"
      : off >= 0
        ? name(off) + " 已断线，请在 60 秒内重连"
        : !live
          ? "同步中…"
          : "第 " +
            g.hand +
            " 局　·　" +
            stage(g) +
            "　·　" +
            (g.done
              ? g.players
                  .map((p, i) => (p.won ? name(i) + " 赢得 " + num(p.won) : ""))
                  .filter(Boolean)
                  .join(" / ")
              : "轮到 " + name(g.turn) + "　·　底池 " + num(g.pot));
    get("#history").hidden = !g;
    get("ol").replaceChildren(
      ...(g?.log ?? []).map((l) => {
        const el = document.createElement("li");
        el.textContent = l;
        return el;
      }),
    );
    grid.dataset.count = String(count);
    grid.innerHTML = Array.from({ length: count }, (_, i) => {
      const client = clients[i],
        game = client?.state?.game,
        p = game?.players[i];
      const active = live && game?.turn === i;
      const { call, canRaise } =
        game && p ? limits(game, p) : { call: 0, canRaise: false };
      const hand =
        p && game && game.board.length >= 3 && !p.folded && !conceal
          ? evaluateHand(p.cards, game.board).label
          : "";
      const info = !busy
        ? "等待建房"
        : !client?.connected
          ? "未连接"
          : !p
            ? "已入座"
            : p.won
              ? "赢得 " + num(p.won)
              : p.folded
                ? "已弃牌"
                : game?.done
                  ? "已结算"
                  : active
                    ? "轮到你"
                    : p.status || "等待行动";
      const cards = p && !conceal ? p.cards : [];
      return `<article data-id="${i}" class="${active ? "active" : ""} ${p?.won ? "won" : ""} ${p?.folded ? "folded" : ""}">
 <div class="top">${avatar(i)}<b>${name(i)}${i === 0 ? "<em>房主</em>" : ""}</b><span>${info}</span>${g && client ? '<button data-do="network">' + (client.connected ? "断线" : "重连") + "</button>" : ""}</div>
 <div class="felt"><div class="board">${Array.from({ length: 5 }, (_, k) => card(game?.board[k])).join("")}</div>
 <div class="pair">${card(cards[0], true)}${card(cards[1], true)}</div>
 <div class="stack">${hand ? hand + " · " : ""}筹码 <b>${num(p?.chips ?? 2000)}</b></div><div class="bet">本轮下注 <b>${num(p?.bet ?? 0)}</b></div>
 </div>
 <div class="row"><button data-do="fold" ${active ? "" : "disabled"}>弃牌</button><button data-do="call" ${active ? "" : "disabled"}>${call > 0 ? (call === p?.chips ? "全下 " : "跟注 ") + num(call) : "过牌"}</button><button data-do="raise" class="gold" ${active && canRaise ? "" : "disabled"}>${game?.price ? "加注" : "下注"} ＋</button></div></article>`;
    }).join("");
  }
  get("#counts").onclick = (e) => {
    const n = Number((e.target as HTMLElement).dataset.count);
    if (!clients.length && n >= 2 && n <= 6) {
      count = n;
      reset();
    }
  };
  get("#create").onclick = () => {
    if (clients.length || !local) return;
    timeout = window.setTimeout(() => reset("建房超时，请重试。"), 15000);
    join(0);
    render();
  };
  get("#next").onclick = () => {
    if (ready() && clients[0].state?.game?.done) {
      sending = true;
      clients[0].socket.emit("start");
      render();
    }
  };
  get("#hide").onclick = () => {
    conceal = !conceal;
    render();
  };
  get("#close").onclick = () => reset();
  grid.onclick = (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b || b.disabled) return;
    const i = Number(b.closest("article")!.dataset.id),
      action = b.dataset.do;
    if (action === "network") {
      const c = clients[i];
      if (c.connected) c.socket.disconnect();
      else c.socket.connect();
    } else if (action === "raise") raise(i);
    else if (action === "call" || action === "fold") move(i, action);
  };
  get("#panelHome").onclick = () => {
    if (clients.length && !confirm("返回首页会解散当前测试房，确定返回吗？"))
      return;
    reset();
    home();
  };
  if (local) reset();
  else root.innerHTML = "请在本机使用多人测试面板。";
}
