import express from "express";
import { createServer } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { Server, Socket } from "socket.io";
import { act, deal, next, view } from "../services/gameEngine";
import { INITIAL_CHIPS } from "../constants";
import type { Game } from "../types";
import { tunnelControl } from "./tunnel";
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3001);
const app = express();
app.use((_, res, next) => {
  res.set("X-Frame-Options", "DENY");
  next();
});
app.get("/health", (_, res) => res.send("OK"));
app.use(express.static("dist"));
const http = createServer(app),
  io = new Server(http);
type Member = { name: string; token: string; s?: Socket };
type Room = {
  code: string;
  members: Member[];
  game?: Game;
  timer?: NodeJS.Timeout;
};
const rooms = new Map<string, Room>();
function update(r: Room) {
  const names = r.members.map((m) => m.name);
  const offline = r.members.find((m) => !m.s)?.name;
  r.members.forEach((m, id) =>
    m.s?.emit("room", {
      code: r.code,
      names,
      id,
      token: m.token,
      offline,
      game: r.game && view(r.game, id),
    }),
  );
}
function close(r: Room) {
  clearTimeout(r.timer);
  rooms.delete(r.code);
  r.members.forEach((m) => m.s?.emit("closed", "有玩家离开，房间已关闭"));
}
function connected(s: Socket) {
  let room: Room | undefined;
  s.on("enter", (data) => {
    if (room || typeof data?.name !== "string") return;
    const name = data.name.trim().slice(0, 12) || "玩家";
    if (data.code != null && typeof data.code !== "string") return;
    let code = data.code || "";
    if (!code) {
      do {
        code = String(randomInt(100000, 1000000));
      } while (rooms.has(code));
      rooms.set(code, { code, members: [] });
    }
    const r = rooms.get(code);
    if (!r) return s.emit("closed", "房间不存在");
    const old = r.members.find((m) => !m.s && m.token === data.token);
    if (old) old.s = s;
    else if (r.game || r.members.length >= 6)
      return s.emit("closed", "牌局已开始或房间已满");
    else {
      let unique = name;
      for (let n = 2; r.members.some((m) => m.name === unique); n++)
        unique = name + " " + n;
      r.members.push({ s, name: unique, token: randomUUID() });
    }
    room = r;
    if (r.members.every((m) => m.s)) clearTimeout(r.timer);
    update(r);
  });
  s.on("start", () => {
    if (
      !room ||
      room.members[0].s !== s ||
      room.members.length < 2 ||
      room.members.some((m) => !m.s)
    )
      return;
    if (room.game && !room.game.done) return;
    room.game = room.game
      ? next(room.game)
      : deal(
          room.members.map((m) => ({ name: m.name, chips: INITIAL_CHIPS })),
          0,
        );
    update(room);
  });
  s.on("move", (m) => {
    const g = room?.game;
    if (
      room &&
      g &&
      room.members[g.turn]?.s === s &&
      room.members.every((m) => m.s) &&
      act(g, m)
    )
      update(room);
  });
  s.on("leave", () => {
    if (room) close(room);
    room = undefined;
  });
  s.on("disconnect", () => {
    if (!room || !rooms.has(room.code)) return;
    const r = room,
      m = r.members.find((m) => m.s === s);
    if (!m) return;
    m.s = undefined;
    update(r);
    clearTimeout(r.timer);
    r.timer = setTimeout(() => close(r), 60000);
  });
}
io.on("connection", connected);
if (host === "127.0.0.1") {
  const guest = express(),
    probe = randomUUID();
  guest.get("/health", (_, res) =>
    res.set("X-River-Instance", probe).send("OK"),
  );
  guest.use(express.static("dist"));
  const external = createServer(guest);
  new Server(external).on("connection", connected);
  external.listen(0, host, () => {
    const address = external.address();
    if (address && typeof address !== "string")
      tunnelControl(app, port, address.port, probe);
    http.listen(port, host);
  });
} else http.listen(port, host);
