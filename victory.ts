import { explain } from "./services/showdown";
import { card, avatar } from "./art";
import { evaluateHand } from "./services/pokerLogic";
import type { Game, Player } from "./types";
export const crown =
  '<svg class="crown" viewBox="0 0 90 54" fill="currentColor"><path d="M7 14L27 28 45 6 63 28 83 14 74 42H16ZM16 46H74V52H16Z"/><circle cx="6" cy="12" r="5"/><circle cx="84" cy="12" r="5"/><circle cx="45" cy="6" r="5"/></svg>';
export function handLabel(g: Game, p: Player) {
  if (
    !p.cards.length ||
    g.board.length !== 5 ||
    g.players.filter((q) => !q.folded).length === 1
  )
    return p.status;
  const h = evaluateHand(p.cards, g.board),
    r = h.winningCards.map((c) => c.rank);
  switch (h.label) {
    case "对子":
      return "一对 " + r[0];
    case "两对":
      return r[0] + " 和 " + r[2] + " 两对";
    case "三条":
    case "四条":
      return h.label + " " + r[0];
    case "葫芦":
      return r[0] + " 带 " + r[3] + " 葫芦";
    default:
      return h.label + " · " + r[0] + " 高";
  }
}
let timer = 0;
export function clearVictory() {
  clearTimeout(timer);
  document.querySelector("#victory")?.remove();
}
export function celebrate(g: Game, id: number, layout: number[][]) {
  clearVictory();
  const overlay = document.createElement("section");
  overlay.id = "victory";
  overlay.setAttribute("role", "status");
  const winners = g.players.map((_, i) => i).filter((i) => g.players[i].won);
  const group = document.createElement("div");
  group.className = "champions";
  overlay.append(group);
  for (const i of winners) {
    const p = g.players[i],
      block = document.createElement("div");
    block.className = "champion";
    block.innerHTML =
      '<div class="medal">' +
      avatar(i) +
      crown +
      "</div><strong></strong><span></span><b>赢得 " +
      p.won.toLocaleString("en-US") +
      "</b>";
    block.querySelector("strong")!.textContent =
      i === id ? "你赢了！" : p.name + " 获胜";
    block.querySelector("span")!.textContent = handLabel(g, p);
    if (winners.length === 1) {
      const why = document.createElement("div");
      why.className = "why";
      why.textContent = explain(g, id).brief;
      block.append(why);
    }
    group.append(block);
  }
  overlay.dataset.size =
    winners.length === 1 ? "solo" : winners.length > 2 ? "many" : "pair";
  const table = document.querySelector<HTMLElement>("#table")!;
  table.append(overlay);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const exit = () => {
    clearVictory();
    if (reduced) return;
    winners.forEach((i) => {
      const [x, y] = layout[(i - id + layout.length) % layout.length];
      for (let j = 0; j < 16; j++) {
        const chip = document.createElement("i");
        chip.className = "flying award";
        chip.style.backgroundColor = ["#ca3b23", "#205fbb", "#eaa626"][j % 3];
        table.querySelector("#overlay")!.append(chip);
        const offset = (Math.random() - 0.5) * 12;
        chip.animate(
          [
            { left: "50%", top: "41%", opacity: 0, transform: "scale(.55)" },
            { opacity: 1, offset: 0.12 },
            {
              left: (50 + x) / 2 + offset + "%",
              top: (41 + y) / 2 - 8 + Math.random() * 6 + "%",
              transform: "scale(1.35) rotate(180deg)",
              offset: 0.52,
            },
            { opacity: 1, offset: 0.89 },
            {
              left: x + "%",
              top: y + "%",
              opacity: 0,
              transform: "scale(.7) rotate(355deg)",
            },
          ],
          { duration: 900, delay: j * 54, fill: "both", easing: "ease-in-out" },
        ).onfinish = () => chip.remove();
      }
    });
  };
  overlay.onclick = exit;
  if (!reduced) {
    for (let i = 0; i < 78; i++) {
      const spark = document.createElement("i");
      spark.style.left = Math.random() * 100 + "%";
      spark.style.background = ["#ffe2a1", "#fff9da", "#d39746", "#4ce2b5"][
        i % 4
      ];
      overlay.append(spark);
      spark.animate(
        [
          { transform: "translateY(-5cqh) rotate(0deg)" },
          {
            transform:
              "translateY(108cqh) rotate(" +
              (300 + Math.random() * 900) +
              "deg) rotateY(500deg)",
          },
        ],
        {
          duration: 1750 + Math.random() * 1400,
          delay: Math.random() * 1300,
          fill: "both",
        },
      );
    }
  }
  timer = window.setTimeout(exit, 3200);
}

export function victoryHands(g: Game, visible: boolean) {
  const overlay = document.querySelector("#victory");
  if (!overlay) return;
  overlay.querySelector(".show-cards")?.remove();
  if (!visible || !g.done) return;
  const row = document.createElement("div");
  row.className = "show-cards";
  for (const p of g.players) {
    const item = document.createElement("div");
    item.className = p.won ? "took-pot" : "";
    item.innerHTML = "<span></span>" + p.cards.map(card).join("");
    item.querySelector("span")!.textContent =
      p.name + (p.folded ? " · 弃牌" : "");
    row.append(item);
  }
  overlay.append(row);
}
