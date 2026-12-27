import type { Game, Seat, Player, Move } from "../types";
import { createDeck, evaluateHand } from "./pokerLogic";
import {
  BIG_BLIND as BB,
  SMALL_BLIND as SB,
  INITIAL_CHIPS,
} from "../constants";

export const stage = (g: Game) =>
  g.done ? "结算" : ["翻牌前", "", "", "翻牌", "转牌", "河牌"][g.board.length];
export function deal(seats: Seat[], dealer: number, hand = 1) {
  const deck = createDeck();
  const players: Player[] = seats.map(({ name, chips }) => ({
    name,
    chips: chips || INITIAL_CHIPS,
    bet: 0,
    total: 0,
    cards: [deck.pop()!, deck.pop()!],
    folded: false,
    acted: false,
    status: "",
    won: 0,
    returned: 0,
  }));
  const g: Game = {
    players,
    deck,
    board: [],
    dealer,
    hand,
    pot: 0,
    price: BB,
    raise: BB,
    turn: -1,
    done: false,
    log: [],
    actions: [],
  };
  const small = (dealer + (players.length === 2 ? 0 : 1)) % players.length,
    big = (small + 1) % players.length;
  pay(g, players[small], SB, "小盲");
  pay(g, players[big], BB, "大盲");
  advance(g, big);
  return g;
}
export function next(g: Game) {
  return deal(g.players, (g.dealer + 1) % g.players.length, g.hand + 1);
}
function pay(g: Game, p: Player, n: number, label: string) {
  const amount = Math.min(n, p.chips);
  p.chips -= amount;
  p.bet += amount;
  p.total += amount;
  g.pot += amount;
  const aggressive = label === "加注" || label === "下注";
  const text =
    (p.chips ? "" : "全下 · ") +
    label +
    (label === "加注" ? "至 " + p.bet : amount ? " " + amount : "");
  p.status = text;
  g.actions.push({
    seat: g.players.indexOf(p),
    street: stage(g),
    text,
    aggressive,
    amount,
  });
  g.log.push(p.name + " · " + text);
}
export function limits(g: Game, p: Player) {
  const max = p.bet + p.chips;
  return {
    call: Math.min(p.chips, g.price - p.bet),
    min: Math.min(max, g.price + g.raise),
    max,
    canRaise:
      max > g.price &&
      (!p.acted || g.price - p.bet >= g.raise) &&
      g.players.some((q) => q !== p && !q.folded && q.chips > 0),
  };
}
export function act(g: Game, m: Move) {
  if (g.done) return false;
  const p = g.players[g.turn],
    { min, max, canRaise } = limits(g, p);
  if (m === "fold") {
    p.folded = true;
    pay(g, p, 0, "弃牌");
  } else if (m === "call")
    pay(g, p, g.price - p.bet, p.bet === g.price ? "过牌" : "跟注");
  else if (Number.isSafeInteger(m) && canRaise && m >= min && m <= max) {
    const delta = m - g.price;
    pay(g, p, m - p.bet, g.price ? "加注" : "下注");
    g.raise = Math.max(g.raise, delta);
    g.price = m;
  } else return false;
  p.acted = true;
  advance(g, g.turn);
  return true;
}
function advance(g: Game, from: number) {
  const live = g.players.filter((p) => !p.folded);
  if (live.length === 1) return settle(g);
  const able = live.filter((p) => p.chips);
  if (able.length < 2) g.price = Math.max(...live.map((p) => p.bet));
  for (let i = 1; i <= g.players.length; i++) {
    const j = (from + i) % g.players.length,
      p = g.players[j];
    if (
      !p.folded &&
      p.chips &&
      (p.bet < g.price || (!p.acted && able.length > 1))
    ) {
      g.turn = j;
      return;
    }
  }
  if (g.board.length === 5) return settle(g);
  g.board.push(...g.deck.splice(0, g.board.length ? 1 : 3));
  g.price = 0;
  g.raise = BB;
  for (const p of live) {
    p.acted = false;
    p.bet = 0;
    p.status = p.chips ? "" : "全下";
  }
  g.log.push("— " + stage(g) + " —");
  advance(g, g.dealer);
}
export function settle(g: Game) {
  g.done = true;
  g.turn = -1;
  const order = g.players
    .slice(g.dealer + 1)
    .concat(g.players.slice(0, g.dealer + 1));
  const live = order.filter((p) => !p.folded);
  const hands = live.map((p) => ({
    p,
    hand:
      live.length === 1
        ? { score: 0, label: "其他玩家弃牌" }
        : evaluateHand(p.cards, g.board),
  }));
  let prev = 0;
  for (const cap of [...new Set(order.map((p) => p.total))].sort(
    (a, b) => a - b,
  )) {
    const paid = order.filter((p) => p.total >= cap);
    const pool = paid.length * (cap - prev);
    prev = cap;
    if (!pool) continue;
    const eligible = hands.filter((h) => h.p.total >= cap);
    const best = Math.max(...eligible.map((h) => h.hand.score));
    const winners = eligible.filter((h) => h.hand.score === best);
    if (!winners.length || paid.length === 1) {
      paid.forEach((p) => {
        const refund = pool / paid.length;
        p.chips += refund;
        p.returned += refund;
        g.log.push(p.name + " · 退回未跟注筹码 " + refund);
      });
      continue;
    }
    winners.forEach(({ p, hand }, i) => {
      const share =
        Math.floor(pool / winners.length) + Number(i < pool % winners.length);
      p.chips += share;
      p.won += share;
      p.status = hand.label;
    });
  }
  for (const p of order) {
    p.bet = 0;
    if (p.won) g.log.push(p.name + " · " + p.status + " · 分得底池 " + p.won);
  }
}
export function view(g: Game, id: number): Game {
  const reveal = g.done && g.players.filter((p) => !p.folded).length > 1;
  return {
    ...g,
    deck: [],
    players: g.players.map((p, i) => ({
      ...p,
      cards: i === id || (reveal && !p.folded) ? p.cards : [],
    })),
  };
}
export function bot(g: Game): Move {
  const p = g.players[g.turn],
    { call, min, canRaise } = limits(g, p);
  const [a, b] = p.cards;
  const strength = g.board.length
    ? Math.floor(evaluateHand(p.cards, g.board).score / 1e6)
    : a.rank === b.rank
      ? 3
      : [a, b].some((c) => "AKQJ".includes(c.rank))
        ? 2
        : 1;
  if (canRaise && g.price <= BB * 3 && Math.random() < 0.045 * strength)
    return min;
  if (
    call &&
    Math.random() <
      Math.min(
        0.87,
        0.15 + (call / g.pot) * 1.6 + (call > 100 ? 0.28 : 0) - strength * 0.11,
      )
  )
    return "fold";
  return "call";
}
