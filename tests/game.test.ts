import test from "node:test";
import assert from "node:assert/strict";
import { deal, limits, act, view, settle } from "../services/gameEngine";
import { evaluateHand } from "../services/pokerLogic";
import type { Card, Rank } from "../types";
const players = (...stacks: number[]) =>
  stacks.map((chips, i) => ({ name: String(i), chips }));
const cards = (ranks: string): Card[] =>
  [...ranks].map((r, i) => ({
    rank: r as Rank,
    suit: i % 2 ? "diamonds" : "spades",
  }));
test("heads up, private cards, minimum raise and street order", () => {
  const g = deal(players(2000, 2000), 0);
  assert.equal(g.turn, 0);
  assert.equal(view(g, 0).deck.length, 0);
  assert.equal(view(g, 0).players[1].cards.length, 0);
  for (const m of [1, NaN, 39, 42.5, 2001]) assert.equal(act(g, m), false);
  act(g, "call");
  act(g, "call");
  assert.equal(g.turn, 1);
  assert.equal(g.board.length, 3);
  act(g, "fold");
  assert.equal(g.players[0].chips, 2020);
  assert.equal(view(g, 1).players[0].cards.length, 0);
});
test("short all-in does not reopen betting", () => {
  const g = deal(players(100, 50, 100), 0);
  act(g, 40);
  act(g, 50);
  act(g, "call");
  assert.equal(limits(g, g.players[0]).canRaise, false);
  act(g, "call");
  assert.equal(g.turn, 2);
});
test("side pot and uncalled chips", () => {
  const g = deal(players(100, 200, 300), 0);
  g.players.forEach((p, i) => {
    p.total = (i + 1) * 100;
    p.chips = 0;
    p.cards = cards(["AA", "KK", "QQ"][i]);
  });
  g.pot = 600;
  g.board = cards("24579");
  settle(g);
  assert.deepEqual(
    g.players.map((p) => p.chips),
    [300, 200, 100],
  );
});
test("odd chip goes left of dealer", () => {
  const g = deal(players(21, 21, 21), 0);
  g.players.forEach((p) => {
    p.total = 21;
    p.chips = 0;
  });
  g.players[2].folded = true;
  g.board = cards("23456");
  g.players[0].cards = cards("KK");
  g.players[1].cards = cards("QQ");
  settle(g);
  assert.deepEqual(
    g.players.map((p) => p.chips),
    [31, 32, 0],
  );
});
test("wheel loses to six high", () => {
  assert.ok(
    evaluateHand([], cards("A2345")).score <
      evaluateHand([], cards("23456")).score,
  );
});
test("1000 varied hands terminate and conserve chips", () => {
  for (let n = 0; n < 1000; n++) {
    const seats = players(
      ...Array.from(
        { length: 2 + (n % 5) },
        () => 1 + Math.floor(Math.random() * 250),
      ),
    );
    const g = deal(seats, n % seats.length);
    for (let i = 0; !g.done && i < 200; i++) {
      const p = g.players[g.turn];
      assert.ok(p.chips && !p.folded);
      const l = limits(g, p);
      assert.ok(
        act(
          g,
          Math.random() < 0.14
            ? "fold"
            : l.canRaise && Math.random() < 0.38
              ? Math.random() < 0.5
                ? l.min
                : l.max
              : "call",
        ),
      );
    }
    assert.ok(g.done);
    assert.equal(
      g.players.reduce((n, p) => n + p.chips, 0),
      seats.reduce((n, p) => n + p.chips, 0),
    );
  }
});
test("raise totals, skipped calls and net payout", () => {
  const g = deal(players(2000, 2000), 0);
  act(g, 80);
  assert.deepEqual(view(g, 1).actions.at(-1), {
    seat: 0,
    street: "翻牌前",
    amount: 70,
    aggressive: true,
    text: "加注至 80",
  });
  act(g, "fold");
  const p = g.players[0];
  assert.equal(p.returned, 60);
  assert.equal(p.won, 40);
  assert.equal(p.won + p.returned - p.total, 20);
});
import { explain } from "../services/showdown";
test("two pair comparison ignores folded jacks and explains a tie", () => {
  const g = deal(players(2000, 2000, 2000, 2000, 2000), 2);
  const parse = (s: string) =>
    s
      .split(" ")
      .map((pair) => ({
        rank: pair.slice(0, -1) as Rank,
        suit: (
          { h: "hearts", d: "diamonds", s: "spades", c: "clubs" } as const
        )[pair.at(-1) as "h" | "s" | "d" | "c"],
      }));
  const hands = ["8s 6d", "Js 2d", "Jc 10s", "3h Jd", "4s 3c"];
  g.players.forEach((p, i) => {
    p.name = ["我", "Milo", "Leo", "Luna", "Ace"][i];
    p.cards = parse(hands[i]);
  });
  g.deck = parse("Qc Ad Ac 9d Qd");
  act(g, 60);
  act(g, "call");
  act(g, "fold");
  act(g, "fold");
  while (!g.done) act(g, "call");
  const r = explain(g, 0);
  assert.equal(g.players[1].won, 190);
  assert.match(r.brief, /踢脚牌.*Milo 的 J > 你和 Ace 的 9/);
  assert.match(r.folds, /Leo、Luna 已弃牌/);
  g.players[1].cards = parse("7s 2d");
  assert.match(explain(g, 0).brief, /平分/);
});
test("explain main pot and side pot separately", () => {
  const g = deal(players(40, 100, 100), 0);
  g.players.forEach((p, i) => (p.cards = cards(["AA", "KK", "QQ"][i])));
  g.deck = cards("24579");
  act(g, 40);
  act(g, 100);
  act(g, "call");
  const r = explain(g, 0);
  assert.equal(r.lines.length, 2);
  assert.match(r.lines[0], /主池.*A > .* K/);
  assert.match(r.lines[1], /边池.*K > .* Q/);
});
