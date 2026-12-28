import { explain } from "./services/showdown";
import type { Game, Player } from "./types";
import { stage } from "./services/gameEngine";
import { evaluateHand } from "./services/pokerLogic";
import { avatar } from "./art";

export const safe = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const num = (n: number) => n.toLocaleString("en-US");
const net = (p: Player) => p.won + p.returned - p.total;
const change = (p: Player) =>
  net(p) > 0
    ? "净赢 " + num(net(p))
    : net(p) < 0
      ? "净输 " + num(-net(p))
      : "持平";
import { crown, handLabel } from "./victory";
export function feedback(g: Game, id: number) {
  const name = (i: number) => (i === id ? "你" : safe(g.players[i].name));
  const winners = g.players.map((_, i) => i).filter((i) => g.players[i].won);
  const last = g.actions.at(-1)!;
  const lead = g.actions
    .slice()
    .reverse()
    .find((a) => a.street === stage(g) && a.aggressive);
  const feed = g.actions
    .slice(-4)
    .map(
      (a) =>
        `<span class="${a.aggressive ? "hot" : ""}">${avatar(a.seat)}<b>${name(a.seat)}</b>${a.text}</span>`,
    )
    .join("");
  const payout = winners.reduce((sum, i) => sum + g.players[i].won, 0);
  const winner = winners.map((i) => name(i)).join("、");
  const reason = explain(g, id);
  const ribbon = g.done
    ? `<button id="outcome"><strong>${crown}<b>${winner}</b> 赢得底池 ${num(payout)}</strong><small>${winners.length === 1 ? handLabel(g, g.players[winners[0]]) : "多人分池"}　·　查看结算 ›</small><span class="why">${safe(reason.brief)}</span></button>`
    : lead
      ? `<div class="leader" role="status">${avatar(lead.seat)}<b>${name(lead.seat)}</b> ${lead.text}</div>`
      : '<div class="stamp">♠　RIVER CLUB　♠</div>';
  function label(i: number) {
    const p = g.players[i];
    if (p.won)
      return '<label class="prize">赢家 · 分得 ' + num(p.won) + "</label>";
    if (p.folded) return "<label>弃牌</label>";
    if (g.done)
      return p.cards.length && g.board.length === 5
        ? "<label>" + evaluateHand(p.cards, g.board).label + "</label>"
        : "";
    if (g.turn === i)
      return (
        '<label class="turn">' + (id === i ? "轮到你" : "行动中…") + "</label>"
      );
    if (!p.status) return "";
    return (
      '<label class="' +
      (lead?.seat === i ? "push" : "") +
      '">' +
      p.status
        .replace("全下 · 加注至", "全下至")
        .replace("全下 · 跟注", "全下") +
      "</label>"
    );
  }
  const details = g.done
    ? g.players
        .map(
          (p, i) =>
            `<div class="line ${p.won ? "paid" : ""}">${avatar(i)}<div><b>${name(i)}</b><small>${p.folded ? "弃牌" : p.won ? p.status : "未获胜"} · 投入 ${num(p.total)}${p.returned ? " · 退回 " + num(p.returned) : ""}</small></div><div>${change(p)}<small>分得 ${num(p.won)}</small></div></div>`,
        )
        .join("")
    : "";
  return {
    feed,
    ribbon,
    label,
    details: g.done
      ? '<div class="explain"><b>获胜原因</b>' +
        reason.lines.map((line) => "<p>" + safe(line) + "</p>").join("") +
        "<small>" +
        safe(reason.folds) +
        "</small></div>" +
        details
      : details,
    lead,
    last,
    summary: "本局" + change(g.players[id]),
  };
}

export function animateAction(g: Game, id: number, layout: number[][]) {
  const root = document.querySelector<HTMLElement>("#overlay")!;
  const last = g.actions.at(-1)!;
  if (!last.amount) return;
  const index = (last.seat - id + layout.length) % layout.length;
  const [x, y] = layout[index];
  const endY = root.clientWidth < 680 ? 42 : 34;
  const big = last.aggressive;
  if (big) {
    const seat = root.querySelectorAll(".seat")[index];
    seat.classList.add("raising");
    const banner = document.createElement("div");
    banner.className = "raise-flash";
    banner.innerHTML =
      avatar(last.seat) + "<div><b></b><strong></strong></div>";
    banner.querySelector("b")!.textContent =
      last.seat === id ? "你" : g.players[last.seat].name;
    banner.querySelector("strong")!.textContent = last.text;
    root.append(banner);
    banner.animate(
      [
        { opacity: 0, transform: "scale(.6) translateY(28px)" },
        { opacity: 1, transform: "scale(1.09)", offset: 0.16 },
        { opacity: 1, transform: "scale(1)", offset: 0.25 },
        { opacity: 1, transform: "scale(1)", offset: 0.83 },
        { opacity: 0, transform: "translateY(-28px) scale(.8)" },
      ],
      { duration: 1950, easing: "ease-out" },
    ).onfinish = () => banner.remove();
    root
      .querySelector(".pot")
      ?.animate(
        [{ scale: 1 }, { scale: 1.28, background: "#9a4315" }, { scale: 1 }],
        { delay: 970, duration: 660 },
      );
  }
  for (let i = 0; i < (big ? 13 : 3); i++) {
    const disk = document.createElement("i");
    disk.className = big ? "flying stake" : "flying";
    if (big)
      disk.style.backgroundColor = ["#e04426", "#174fac", "#e8a229"][i % 3];
    root.append(disk);
    const bend = (x === 50 ? 1 : Math.sign(x - 50)) * (big ? 9 : 2);
    disk.animate(
      [
        { left: x + "%", top: y + "%", opacity: 0, transform: "scale(.45)" },
        { opacity: 1, offset: 0.12 },
        {
          left: (x + 50) / 2 + bend + ((i % 3) - 1) * 1.3 + "%",
          top: (y + endY) / 2 - (x === 50 ? 0 : 8) + "%",
          transform: "scale(1.12) rotate(195deg)",
          offset: 0.52,
        },
        { opacity: 1, offset: 0.86 },
        {
          left: 49 + (i % 3) + "%",
          top: endY + "%",
          opacity: 0,
          transform: "scale(.68) rotate(390deg)",
        },
      ],
      {
        duration: big ? 950 : 450,
        delay: (big ? 180 : 0) + i * 54,
        easing: "ease-in-out",
        fill: "both",
      },
    ).onfinish = () => disk.remove();
  }
}
