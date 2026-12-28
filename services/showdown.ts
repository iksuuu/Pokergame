import type { Game, HandResult } from "../types";
import { evaluateHand } from "./pokerLogic";

// Cards are already in tie-break order, including the low ace in a wheel.
function comparison(a: HandResult, b: HandResult) {
  if (a.label !== b.label)
    return { label: "牌型", high: a.label, low: b.label };
  const i = a.winningCards.findIndex(
    (c, j) => c.rank !== b.winningCards[j].rank,
  );
  const parts: Record<string, string[]> = {
    对子: ["对子点数", "", "第一踢脚牌", "第二踢脚牌", "第三踢脚牌"],
    两对: ["大对子", "", "小对子", "", "踢脚牌"],
    三条: ["三条点数", "", "", "第一踢脚牌", "第二踢脚牌"],
    四条: ["四条点数", "", "", "", "踢脚牌"],
    葫芦: ["三条点数", "", "", "对子点数"],
    顺子: ["顺子顶牌"],
    同花顺: ["同花顺顶牌"],
  };
  return {
    label: parts[a.label]?.[i] || a.label + "第" + (i + 1) + "张",
    high: a.winningCards[i].rank,
    low: b.winningCards[i].rank,
  };
}

export function explain(g: Game, id: number) {
  const result = { brief: "", lines: [] as string[], folds: "" };
  if (!g.done) return result;
  const name = (i: number) => (i === id ? "你" : g.players[i].name);
  const seats = g.players.map((_, i) => i);
  const folded = seats.filter((i) => g.players[i].folded);
  const live = seats.filter((i) => !g.players[i].folded);
  if (folded.length)
    result.folds = folded.map(name).join("、") + " 已弃牌，不参与比牌";
  if (live.length === 1) {
    result.brief = "其他玩家均弃牌，无需比牌";
    result.lines.push(name(live[0]) + " 是唯一未弃牌的玩家");
    return result;
  }
  const ranked = live
    .map((i) => ({ i, h: evaluateHand(g.players[i].cards, g.board) }))
    .sort((a, b) => b.h.score - a.h.score);
  // A folded contribution can increase a pot without changing who contests it.
  let previous = -1;
  for (const cap of [...new Set(g.players.map((p) => p.total))].sort(
    (a, b) => a - b,
  )) {
    if (!cap || g.players.filter((p) => p.total >= cap).length < 2) continue;
    const contenders = ranked.filter((x) => g.players[x.i].total >= cap);
    if (!contenders.length || contenders.length === previous) continue;
    previous = contenders.length;
    const best = contenders[0].h;
    const leaders = contenders.filter((x) => x.h.score === best.score);
    const winners = leaders.map((x) => name(x.i)).join("、");
    let text = "";
    if (leaders.length > 1) {
      text = winners + " 最佳五张点数相同，平分底池";
      result.brief ||= "最佳五张点数相同，平分底池";
    } else if (contenders.length === 1) {
      text = winners + " 是唯一有资格获奖的玩家";
    } else {
      const second = contenders[1].h;
      const others = contenders
        .filter((x) => x.h.score === second.score)
        .map((x) => name(x.i))
        .join("、");
      const { label, high, low } = comparison(best, second);
      const versus =
        winners +
        " 的 " +
        high +
        " > " +
        others.replace(/、([^、]+)$/, "和 $1") +
        " 的 " +
        low;
      text = label + " · " + versus;
      result.brief ||=
        text.length <= 28 ? text : label + " · " + high + " > " + low;
    }
    result.lines.push(text);
  }
  if (result.lines.length > 1) {
    result.lines = result.lines.map(
      (l, i) => (i ? "边池 " + i : "主池") + " · " + l,
    );
    result.brief = "主池和边池分别结算";
  }
  return result;
}
