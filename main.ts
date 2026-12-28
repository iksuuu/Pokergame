import { shareControl } from "./share";
import gameView from "./game-view.html?raw";
import lobby from "./lobby.html?raw";
import { mountPanel } from "./panel";
import { celebrate, clearVictory, victoryHands } from "./victory";
import "./style.css";
import "./lobby.css";
import { io, Socket } from "socket.io-client";
import { table, seats, betPosition } from "./table";
import { icons, card, avatar } from "./art";
import { act, bot, limits, next, deal, stage } from "./services/gameEngine";
import { evaluateHand } from "./services/pokerLogic";
import { INITIAL_CHIPS } from "./constants";
import type { Game, Move } from "./types";
document.body.insertAdjacentHTML("afterbegin", gameView + lobby);
const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const inviteLink = shareControl(local);
let screen: "home" | "game" | "panel" = "home";
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const dialog = $("dialog") as HTMLDialogElement;
import { feedback, safe, animateAction } from "./feedback";
let lastEvent = "",
  previous = "";
const num = (n: number) => n.toLocaleString("en-US");
const pos = (x: number, y: number) => 'style="left:' + x + "%;top:" + y + '%"';
let draw: ReturnType<typeof table> | undefined;
let showAll = localStorage.showAllCards === "yes";
let lastHand = 0,
  shown = 0;
let socket: Socket | undefined,
  id = 0,
  g: Game,
  botTimer = 0,
  noticeTimer = 0,
  muted = localStorage.mute === "yes",
  audio: AudioContext | undefined;
let code = "",
  names: string[] = [],
  offline = "",
  waiting = false;
let nickname = localStorage.nickname || "我";
function notice(t: string) {
  $("#notice").textContent = t;
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => ($("#notice").textContent = ""), 2400);
}
document.addEventListener("pointerdown", () => {
  if (!muted) audio ??= new AudioContext();
});
function click() {
  if (!audio || muted) return;
  const o = audio.createOscillator(),
    v = audio.createGain();
  o.frequency.value = g.done
    ? 1080
    : g.actions.at(-1)?.aggressive
      ? 460
      : g.turn === id
        ? 900
        : 620;
  v.gain.value = 0.07;
  v.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.065);
  o.connect(v).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.07);
}
function viewScreen(next: typeof screen) {
  screen = next;
  document.body.dataset.page = next;
  document.title =
    next === "panel" ? "多人测试 · River Club" : "River Club · 德州扑克";
}
function home() {
  clearTimeout(botTimer);
  clearVictory();
  waiting = false;
  dialog.close();
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = undefined;
  code = "";
  offline = "";
  lastHand = 0;
  lastEvent = "";
  history.replaceState(null, "", "/");
  viewScreen("home");
}
function requestHome() {
  if (code && !confirm("离开会解散当前好友房，确定返回首页吗？")) return;
  if (code) socket?.emit("leave");
  home();
}
function panel() {
  if (!local || code) return;
  home();
  if (!$("#panelView").shadowRoot) mountPanel($("#panelView"), home);
  viewScreen("panel");
}
function practice() {
  viewScreen("game");
  lastHand = 0;
  socket?.disconnect();
  socket = undefined;
  code = "";
  offline = "";
  waiting = false;
  id = 0;
  previous = "";
  lastEvent = "";
  g = deal(
    ["我", "Milo", "Leo", "Luna", "Ace"].map((name) => ({
      name,
      chips: INITIAL_CHIPS,
    })),
    2,
  );
  render();
}
function move(m: Move) {
  if (g.turn !== id || offline) return;
  if (socket) socket.emit("move", m);
  else if (act(g, m)) {
    click();
    render();
  }
}
function render() {
  if (screen !== "game" || waiting) return;
  clearTimeout(botTimer);
  $(".mode").textContent = code
    ? "房间 " + code
    : ["?demo=ace", "?demo=kicker"].includes(location.search)
      ? "结算演示"
      : "单人练习";
  $("#friends").innerHTML = icons.users + (code ? " 房间" : " 好友房");
  const my = g.players[id],
    mine = g.turn === id,
    mobile = $("#table").clientWidth < 680;
  const layout = seats(g.players.length, mobile);
  if (mobile && g.done)
    for (const seat of layout) if (seat[1] === 32) seat[1] = 27;
  draw ??= table($("#table"));
  draw(g, id);
  const fresh = g.hand !== lastHand;
  if (fresh) shown = 0;
  const board = Array.from({ length: 5 }, (_, i) =>
    g.board[i] ? card(g.board[i]) : '<div class="slot"></div>',
  ).join("");
  const practiceResult = g.done && !socket && !code;
  const revealAll = practiceResult && showAll;
  $("#overlay").classList.toggle("all-hands", revealAll);
  const f = feedback(g, id);
  const eventKey = [code, g.hand, g.actions.length].join(":");
  const changed = eventKey !== lastEvent;
  lastEvent = eventKey;
  if (changed) $("#feed").innerHTML = f.feed;
  if (g.done) previous = record(g);
  else clearVictory();
  $("#overlay").innerHTML =
    (g.done
      ? ""
      : '<div class="pot"><span>底池</span> ' + num(g.pot) + "</div>") +
    '<div class="board">' +
    board +
    "</div>" +
    f.ribbon +
    layout
      .map(([x, y], i) => {
        const j = (i + id) % layout.length,
          p = g.players[j],
          hero = j === id;
        const [u, v] = betPosition(x, y, mobile);
        const cards =
          hero || socket || (practiceResult && (revealAll || p.won > 0))
            ? p.cards
            : [];
        return (
          '<div class="seat ' +
          (hero ? "hero " : "") +
          (p.won ? "winner " : "") +
          (f.last.seat === j && changed ? "acted " : "") +
          (j === g.turn ? "active " : "") +
          (p.folded ? "folded" : "") +
          '" ' +
          pos(x, y) +
          ">" +
          '<div class="hand">' +
          card(cards[0]) +
          card(cards[1]) +
          '</div><div class="badge"><div class="portrait">' +
          avatar(j) +
          "</div><div><b>" +
          (hero ? "我" : safe(p.name)) +
          "</b><strong>" +
          num(p.chips) +
          "</strong></div>" +
          (j === g.dealer ? "<i>D</i>" : "") +
          "</div>" +
          f.label(j) +
          "</div>" +
          (p.bet && !p.folded
            ? '<span class="bet" ' + pos(u, v) + ">" + num(p.bet) + "</span>"
            : "")
        );
      })
      .join("");
  if (g.done) {
    $("#outcome").onclick = showRecord;
    if (changed) celebrate(g, id, layout);
    victoryHands(g, revealAll);
    if (g.players.filter((p) => !p.folded).length > 1) {
      const seats = document.querySelectorAll(".seat");
      g.players.forEach((p, i) => {
        if (!p.won) return;
        const best = evaluateHand(p.cards, g.board).winningCards;
        const hand =
          seats[(i - id + seats.length) % seats.length].querySelectorAll(
            ".face",
          );
        const board = document.querySelectorAll(".board .face");
        [...p.cards, ...g.board].forEach((c, j) => {
          if (best.includes(c))
            (j < 2 ? hand[j] : board[j - 2]).classList.add("best");
        });
      });
    }
  }
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    if (changed && !fresh && !g.done) animateAction(g, id, layout);
    if (fresh)
      document.querySelectorAll(".hand").forEach((el, i) =>
        el.animate(
          [
            { opacity: 0, translate: "0 -28px", scale: 0.7 },
            { opacity: 1, translate: "0", scale: 1 },
          ],
          { duration: 280, delay: i * 40, fill: "backwards" },
        ),
      );
    document.querySelectorAll(".board .face").forEach((el, i) => {
      if (i >= shown)
        el.animate(
          [
            { opacity: 0, transform: "rotateY(90deg)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 300, delay: (i - shown) * 110, fill: "backwards" },
        );
    });
  }
  lastHand = g.hand;
  shown = g.board.length;
  const { call, canRaise } = limits(g, my);
  const info =
    g.board.length >= 3 && !my.folded
      ? evaluateHand(my.cards, g.board).label
      : "";
  const msg = offline
    ? "等待 " + safe(offline) + " 重连"
    : g.done
      ? f.summary
      : mine
        ? call
          ? "轮到你 · 需跟 " + num(call)
          : "轮到你 · 可过牌"
        : safe(g.players[g.turn].name) + " 思考中…";
  $("footer").innerHTML =
    '<div class="meta"><b>第 ' +
    g.hand +
    " 局　·　" +
    stage(g) +
    '</b><small>盲注　10 / 20</small></div><div class="msg">' +
    msg +
    (info && !g.done ? "<small>" + info + "</small>" : "") +
    '</div><div class="actions">' +
    (g.done
      ? (practiceResult
          ? `<button id="showAll" aria-pressed="${showAll}">${showAll ? "隐藏底牌" : "全桌亮牌"}</button>`
          : "") +
        '<button id="replay">重播动画</button><button id="next" class="gold" ' +
        (id ? "disabled" : "") +
        ">" +
        (id ? "等待房主" : "下一局 →") +
        "</button>"
      : '<button id="fold">弃牌</button><button id="call">' +
        (call ? (call === my.chips ? "全下 " : "跟注 ") + num(call) : "过牌") +
        '</button><button class="gold" id="raise" ' +
        (canRaise ? "" : "disabled") +
        ">" +
        (g.price ? "加注" : "下注") +
        " ＋</button>") +
    "</div>";
  if ((!mine && !g.done) || offline)
    document
      .querySelectorAll<HTMLButtonElement>(".actions button")
      .forEach((b) => (b.disabled = true));
  if (g.done)
    $("#replay").onclick = () => {
      celebrate(g, id, layout);
      victoryHands(g, revealAll);
    };
  if (practiceResult)
    $("#showAll").onclick = () => {
      showAll = !showAll;
      localStorage.showAllCards = showAll ? "yes" : "no";
      render();
      $("#showAll").focus({ preventScroll: true });
    };
  if (g.done)
    $("#next").onclick = () => {
      if (["?demo=ace", "?demo=kicker"].includes(location.search)) {
        history.replaceState(null, "", location.pathname);
        practice();
        return;
      }
      if (socket) socket.emit("start");
      else {
        g = next(g);
        render();
      }
    };
  else {
    $("#fold").onclick = () => move("fold");
    $("#call").onclick = () => move("call");
    $("#raise").onclick = raise;
    if (!socket && !mine)
      botTimer = window.setTimeout(
        () => {
          act(g, bot(g));
          click();
          render();
        },
        f.last.aggressive
          ? 2300
          : shown && g.actions.at(-1)?.street !== stage(g)
            ? 1650
            : 1120,
      );
  }
}
function modal(title: string, html: string) {
  dialog.innerHTML =
    '<button id="close" aria-label="关闭">×</button><h2>' +
    title +
    "</h2>" +
    html;
  $("#close").onclick = () => dialog.close();
  dialog.showModal();
}
function raise() {
  const { min, max, call } = limits(g, g.players[id]);
  modal(
    g.price ? "加注至" : "下注",
    '<input type="number" id="amount" min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      min +
      '"><input id="range" type="range" min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      min +
      '"><div class="presets"><button>最小</button><button>半池</button><button>满池</button><button>全下</button></div><button class="gold wide" id="ok">确认</button>',
  );
  const a = $("#amount") as HTMLInputElement,
    r = $("#range") as HTMLInputElement;
  r.oninput = () => (a.value = r.value);
  a.oninput = () => (r.value = a.value);
  document.querySelectorAll<HTMLButtonElement>(".presets button").forEach(
    (b, i) =>
      (b.onclick = () => {
        r.value = String(
          [
            min,
            g.price + Math.ceil((g.pot + call) / 2),
            g.price + g.pot + call,
            max,
          ][i],
        );
        a.value = r.value;
      }),
  );
  $("#ok").onclick = () => {
    if (!a.value || !a.reportValidity()) return;
    dialog.close();
    move(+a.value);
  };
}
$("#history").innerHTML = icons.history;
function record(state: Game) {
  const details = feedback(state, id).details;
  return (
    details +
    "<h3>行动记录</h3>" +
    state.log
      .map(
        (l) =>
          '<p class="' +
          (l.includes("加注至") ? "highlight" : "") +
          '">' +
          safe(l) +
          "</p>",
      )
      .join("")
  );
}
function showRecord() {
  modal(
    "第 " + g.hand + " 局 · " + (g.done ? "结算" : "记录"),
    (!g.done && previous
      ? "<details><summary>上一局结算</summary>" + previous + "</details>"
      : "") + record(g),
  );
  dialog.scrollTop = 0;
}
$("#history").onclick = showRecord;
$("#feed").onclick = showRecord;
$("#settings").innerHTML = icons.settings;
$("#settings").onclick = () => {
  modal(
    "牌桌设置",
    '<p>无限注德州扑克 · 盲注 10 / 20</p><p>每人起始 2,000 筹码，输光后下局自动补充。仅供娱乐。</p><p>牌型由强到弱</p><p>同花顺 › 四条 › 葫芦 › 同花 › 顺子 › 三条 › 两对 › 对子 › 高牌</p><button class="wide" id="restart">' +
      (socket ? "退出好友房" : "重新开始练习") +
      "</button>",
  );
  if (local && !code) {
    const test = document.createElement("button");
    test.className = "wide";
    test.textContent = "本地多人测试 · 2–6 人";
    test.onclick = panel;
    dialog.append(test);
  }
  $("#restart").onclick = () => {
    if (code) requestHome();
    else {
      home();
      practice();
    }
  };
};
$("#sound").innerHTML = muted ? icons.mute : icons.sound;
$("#sound").onclick = () => {
  muted = !muted;
  localStorage.mute = muted ? "yes" : "no";
  $("#sound").innerHTML = muted ? icons.mute : icons.sound;
  notice(muted ? "音效已关闭" : "音效已开启");
};
function leave() {
  if (code) socket?.emit("leave");
  home();
}
function friends() {
  if (code) {
    modal(
      "好友房 · " + code,
      "<p>" +
        names.map(safe).join("　·　") +
        '</p><button class="wide" id="copy">复制邀请链接</button>' +
        (waiting && !id
          ? '<button class="gold wide" id="start" ' +
            (names.length < 2 ? "disabled" : "") +
            ">开始游戏</button>"
          : waiting
            ? "<p>等待房主开始</p>"
            : "") +
        '<button class="wide" id="leave">离开房间</button>',
    );
    $("#copy").onclick = () => inviteLink(code, $("#copy"));
    if (waiting && !id) $("#start").onclick = () => socket?.emit("start");
    $("#leave").onclick = requestHome;
    return;
  }
  modal(
    "好友房",
    '<p>2–6 人 · 输入昵称后创建或加入房间</p><input id="name" maxlength="12" placeholder="昵称" value="' +
      safe(nickname === "我" ? "" : nickname) +
      '"><button class="wide gold" id="create">创建房间</button><input id="code" maxlength="6" inputmode="numeric" placeholder="六位房间号"><button class="wide" id="join">加入房间</button><p id="error"></p>',
  );
  if (local) {
    const test = document.createElement("button");
    test.className = "wide";
    test.textContent = "本地多人测试 · 一人控制 2–6 个座位";
    test.onclick = panel;
    dialog.append(test);
  }
  $("#create").onclick = () => connect("");
  $("#join").onclick = () => {
    const v = ($("#code") as HTMLInputElement).value;
    if (/^\d{6}$/.test(v)) connect(v);
    else $("#error").textContent = "请输入六位房间号";
  };
}
function connect(target: string) {
  nickname = ($("#name") as HTMLInputElement).value.trim() || "玩家";
  localStorage.nickname = nickname;
  socket?.disconnect();
  previous = "";
  const s = (socket = io({ reconnectionAttempts: 8 }));
  $("#error").textContent = "连接中…";
  s.on("connect", () =>
    s.emit("enter", {
      name: nickname,
      code: code || target,
      token: sessionStorage.getItem("seat" + (code || target)),
    }),
  );
  s.on("connect_error", () => {
    if (!code) {
      s.disconnect();
      socket = undefined;
      const e = document.querySelector("#error");
      if (e) e.textContent = "无法连接好友房服务，请检查服务器";
    }
  });
  s.on("disconnect", () => {
    if (code) {
      offline = "网络";
      if (!waiting) render();
    }
  });
  s.on("closed", (message) => {
    leave();
    notice(message);
  });
  s.on("room", (r) => {
    code = r.code;
    names = r.names;
    id = r.id;
    offline = r.offline;
    sessionStorage.setItem("seat" + code, r.token);
    history.replaceState(null, "", "?room=" + code);
    waiting = !r.game;
    if (waiting) {
      clearTimeout(botTimer);
      friends();
      $("#close").hidden = true;
      return;
    }
    dialog.close();
    viewScreen("game");
    g = r.game;
    click();
    render();
  });
}
dialog.oncancel = (e) => {
  if (waiting) e.preventDefault();
};
dialog.onclose = () => {
  if (!code && !dialog.open && location.search.includes("room="))
    history.replaceState(null, "", "/");
  if (waiting && !dialog.open) friends();
  else if (!code && !dialog.open && socket) {
    socket.disconnect();
    socket = undefined;
  }
};
$("#friends").onclick = () => friends();
$("#homeButton").onclick = requestHome;
$("#solo").onclick = practice;
$("#multi").onclick = () => friends();
$("#testPanel").hidden = !local;
$("#testPanel").onclick = panel;
viewScreen("home");
const route = new URLSearchParams(location.search);
if (location.pathname === "/panel.html" && local) {
  panel();
  history.replaceState(null, "", "/panel.html");
}
if (["ace", "raise", "kicker"].includes(route.get("demo") || "")) practice();
if (location.search === "?demo=raise") {
  g = deal(
    g.players.map((p) => ({ name: p.name, chips: INITIAL_CHIPS })),
    1,
  );
  act(g, 120);
  history.replaceState(null, "", location.pathname);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      lastEvent = "";
      render();
    }),
  );
}
if (["?demo=ace", "?demo=kicker"].includes(location.search)) {
  // Standalone example using the supplied showdown. The next deal starts a fresh practice session.
  const kicker = location.search === "?demo=kicker";
  const cards = (s: string) =>
    s.split(" ").map((pair) => ({
      rank: pair.slice(0, -1) as import("./types").Rank,
      suit: ({ h: "hearts", s: "spades", c: "clubs", d: "diamonds" } as const)[
        pair.at(-1) as "h" | "s" | "c" | "d"
      ],
    }));
  g = deal(
    g.players.map(({ name }, i) => ({
      name,
      chips: kicker ? 2000 : [1900, 2000, 2000, 1990, 2110][i],
    })),
    kicker ? 2 : 4,
  );
  const hands = kicker
    ? ["8s 6d", "Js 2d", "Jc 10s", "3h Jd", "4s 3c"]
    : ["4d 2s", "9d Jh", "4h Jd", "Ks Qh", "Ad 5s"];
  g.players.forEach((p, i) => (p.cards = cards(hands[i])));
  g.deck = cards(kicker ? "Qc Ad Ac 9d Qd" : "8c Ah 7s 6c 2h");
  if (kicker) {
    act(g, 60);
    act(g, "call");
    act(g, "fold");
    act(g, "fold");
  }
  while (!g.done) act(g, g.turn === 3 ? "fold" : "call");
  render();
  $(".mode").textContent = "结算演示";
}
new ResizeObserver(() => {
  if (!waiting) render();
}).observe($("#table"));
const invite = route.get("room");
if (invite !== null) {
  if (!/^\d{6}$/.test(invite)) {
    modal("邀请链接无效", "<p>请向房主索取包含六位房间号的邀请链接。</p>");
  } else {
    modal(
      "加入好友房 · " + invite,
      '<form id="invitation"><label for="name">你的昵称</label>' +
        '<input id="name" maxlength="12" placeholder="昵称" value="' +
        safe(nickname === "我" ? "" : nickname) +
        '">' +
        '<button class="wide gold" type="submit" id="join">加入房间</button><p id="error" role="status"></p></form>',
    );
    $("#invitation").onsubmit = (e) => {
      e.preventDefault();
      if (!socket) connect(invite);
    };
    if (sessionStorage.getItem("seat" + invite)) connect(invite);
    else ($("#name") as HTMLInputElement).select();
  }
}
