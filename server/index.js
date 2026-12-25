import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { WSServer } from "./ws.js";
import {
  MAX_PLAYERS,
  UnoRoom,
  generateRoomCode,
  sanitizeName,
} from "./game.js";

console.log("test");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

const DISCONNECT_GRACE_MS = 60 * 1000;
const EMPTY_ROOM_TTL_MS = 2 * 60 * 1000;
const BOT_THINK_MS = 850;
const BOT_DRAW_FOLLOWUP_MS = 550;

// Tells the client not to auto-reconnect; keep in sync with public/app.js.
const CLOSE_SESSION_TAKEN_OVER = 4001;

function createSessionId() {
  return `s_${crypto.randomBytes(16).toString("hex")}`;
}

function createPlayerId() {
  return `p_${crypto.randomBytes(8).toString("hex")}`;
}

export function createUnoServer({
  disconnectGraceMs = DISCONNECT_GRACE_MS,
  botThinkMs = BOT_THINK_MS,
  heartbeatMs = 25000,
} = {}) {
  const rooms = new Map(); // code -> UnoRoom
  const socketMeta = new Map(); // WSClient -> { roomCode, playerId, sessionId }
  const playerSockets = new Map(); // `${roomCode}:${playerId}` -> WSClient
  const disconnectTimers = new Map(); // `${roomCode}:${playerId}` -> Timeout
  const botTimers = new Map(); // roomCode -> Timeout

  function socketKey(roomCode, playerId) {
    return `${roomCode}:${playerId}`;
  }

  function sendJson(ws, payload) {
    if (ws && ws.isOpen) ws.send(payload);
  }

  function getPublicRooms() {
    const list = [];
    for (const room of rooms.values()) {
      if (!room.settings.isPublic) continue;
      const hasConnectedHuman = room.players.some(
        (p) => !p.isBot && p.connected,
      );
      if (!hasConnectedHuman) continue;
      list.push(room.getSummary());
    }
    list.sort((a, b) => {
      if (a.status === "lobby" && b.status !== "lobby") return -1;
      if (a.status !== "lobby" && b.status === "lobby") return 1;
      return b.playerCount - a.playerCount;
    });
    return list;
  }

  function broadcastRoomList() {
    const payload = { type: "room_list", rooms: getPublicRooms() };
    for (const [ws, meta] of socketMeta.entries()) {
      if (!meta.roomCode && ws.isOpen) {
        ws.send(payload);
      }
    }
  }

  function broadcastRoomState(room) {
    for (const player of room.players) {
      if (player.isBot) continue;
      const ws = playerSockets.get(socketKey(room.code, player.id));
      if (ws && ws.isOpen) {
        ws.send({
          type: "state",
          state: room.getStateForPlayer(player.id),
        });
      }
    }
    scheduleBotTurn(room);
    broadcastRoomList();
  }

  function broadcastRoomMessage(room, payload) {
    for (const player of room.players) {
      if (player.isBot) continue;
      const ws = playerSockets.get(socketKey(room.code, player.id));
      if (ws && ws.isOpen) ws.send(payload);
    }
  }

  function clearBotTimer(roomCode) {
    const timer = botTimers.get(roomCode);
    if (timer) {
      clearTimeout(timer);
      botTimers.delete(roomCode);
    }
  }

  function scheduleBotTurn(room) {
    clearBotTimer(room.code);
    if (room.status !== "playing" || !room.game) return;
    const current = room.getCurrentPlayer();
    if (!current || !current.isBot) return;

    const delay = room.game.drawnPlayableCardId
      ? Math.min(BOT_DRAW_FOLLOWUP_MS, botThinkMs)
      : botThinkMs;

    const timer = setTimeout(() => {
      botTimers.delete(room.code);
      const liveRoom = rooms.get(room.code);
      if (!liveRoom || liveRoom.status !== "playing") return;
      const active = liveRoom.getCurrentPlayer();
      if (!active || !active.isBot || active.id !== current.id) return;

      const decision = liveRoom.chooseBotAction(active.id);
      if (!decision) return;

      if (decision.action === "play") {
        if (decision.callUnoFirst) {
          liveRoom.callUno(active.id);
        }
        liveRoom.playCard(active.id, decision.cardId, decision.chosenColor);
      } else if (decision.action === "draw") {
        liveRoom.drawCard(active.id);
      } else if (decision.action === "pass") {
        liveRoom.passTurn(active.id);
      }
      broadcastRoomState(liveRoom);
    }, delay);
    timer.unref?.();
    botTimers.set(room.code, timer);
  }

  function clearDisconnectTimer(roomCode, playerId) {
    const key = socketKey(roomCode, playerId);
    const timer = disconnectTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      disconnectTimers.delete(key);
    }
  }

  function deleteRoomIfEmpty(roomCode) {
    const room = rooms.get(roomCode);
    if (!room) return;
    const humans = room.players.filter((p) => !p.isBot);
    if (humans.length === 0) {
      clearBotTimer(roomCode);
      for (const p of room.players) {
        clearDisconnectTimer(roomCode, p.id);
        playerSockets.delete(socketKey(roomCode, p.id));
      }
      rooms.delete(roomCode);
      broadcastRoomList();
    }
  }

  function detachSocketFromRoom(ws, { explicitLeave = false } = {}) {
    const meta = socketMeta.get(ws);
    if (!meta || !meta.roomCode || !meta.playerId) return;

    const { roomCode, playerId } = meta;
    const key = socketKey(roomCode, playerId);
    const activeSocket = playerSockets.get(key);
    const room = rooms.get(roomCode);

    meta.roomCode = null;
    meta.playerId = null;

    if (activeSocket === ws) {
      playerSockets.delete(key);
    } else if (!explicitLeave) {
      // A newer socket already took over this player session.
      return;
    }

    if (!room) return;

    if (explicitLeave) {
      clearDisconnectTimer(roomCode, playerId);
      room.removePlayer(playerId, "left the room.");
      deleteRoomIfEmpty(roomCode);
      if (rooms.has(roomCode)) {
        broadcastRoomState(room);
      }
      sendJson(ws, { type: "left_room" });
      sendJson(ws, { type: "room_list", rooms: getPublicRooms() });
      return;
    }

    const player = room.getPlayer(playerId);
    if (!player) return;
    player.connected = false;
    player.disconnectedAt = Date.now();
    broadcastRoomState(room);

    clearDisconnectTimer(roomCode, playerId);
    const timer = setTimeout(() => {
      disconnectTimers.delete(key);
      const liveRoom = rooms.get(roomCode);
      if (!liveRoom) return;
      const livePlayer = liveRoom.getPlayer(playerId);
      if (!livePlayer || livePlayer.connected) return;
      liveRoom.removePlayer(playerId, "disconnected.");
      deleteRoomIfEmpty(roomCode);
      if (rooms.has(roomCode)) {
        broadcastRoomState(liveRoom);
      }
    }, disconnectGraceMs);
    timer.unref?.();
    disconnectTimers.set(key, timer);
  }

  function handleMessage(ws, raw) {
    let msg;
    try {
      msg =
        typeof raw === "string"
          ? JSON.parse(raw)
          : JSON.parse(raw.toString("utf8"));
    } catch {
      sendJson(ws, { type: "error", message: "Invalid JSON payload." });
      return;
    }
    if (!msg || typeof msg.type !== "string") {
      sendJson(ws, { type: "error", message: "Missing message type." });
      return;
    }

    const meta = socketMeta.get(ws);
    if (!meta) return;

    if (msg.type === "ping") {
      sendJson(ws, { type: "pong", serverTime: Date.now() });
      return;
    }

    if (msg.type === "list_rooms") {
      sendJson(ws, { type: "room_list", rooms: getPublicRooms() });
      return;
    }

    if (msg.type === "create_room") {
      if (meta.roomCode) {
        detachSocketFromRoom(ws, { explicitLeave: true });
      }
      const code = generateRoomCode(new Set(rooms.keys()));
      const sessionId =
        typeof msg.sessionId === "string" && msg.sessionId.length >= 6
          ? msg.sessionId.slice(0, 64)
          : createSessionId();
      const playerId = createPlayerId();
      const room = new UnoRoom(
        code,
        { id: playerId, sessionId, name: msg.name },
        msg.settings,
      );
      rooms.set(code, room);

      meta.roomCode = code;
      meta.playerId = playerId;
      meta.sessionId = sessionId;
      playerSockets.set(socketKey(code, playerId), ws);

      sendJson(ws, {
        type: "joined",
        roomCode: code,
        playerId,
        sessionId,
      });
      broadcastRoomState(room);
      return;
    }

    if (msg.type === "join_room") {
      const code = String(msg.roomCode || "")
        .trim()
        .toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: "error", message: `Room "${code}" not found.` });
        return;
      }

      const providedSession =
        typeof msg.sessionId === "string" && msg.sessionId.length >= 6
          ? msg.sessionId.slice(0, 64)
          : null;

      // Attempt session reconnect first (even if game is already in progress!)
      if (providedSession) {
        const existing = room.getPlayerBySession(providedSession);
        if (existing && !existing.isBot) {
          if (
            meta.roomCode &&
            (meta.roomCode !== code || meta.playerId !== existing.id)
          ) {
            detachSocketFromRoom(ws, { explicitLeave: true });
          }

          clearDisconnectTimer(code, existing.id);
          const prevSocket = playerSockets.get(socketKey(code, existing.id));
          if (prevSocket && prevSocket !== ws) {
            const prevMeta = socketMeta.get(prevSocket);
            if (prevMeta) {
              prevMeta.roomCode = null;
              prevMeta.playerId = null;
            }
            prevSocket.close(
              CLOSE_SESSION_TAKEN_OVER,
              "Session resumed elsewhere",
            );
          }

          existing.connected = true;
          existing.disconnectedAt = null;
          if (msg.name && room.status === "lobby") {
            existing.name = sanitizeName(msg.name);
          }

          meta.roomCode = code;
          meta.playerId = existing.id;
          meta.sessionId = existing.sessionId;
          playerSockets.set(socketKey(code, existing.id), ws);

          sendJson(ws, {
            type: "joined",
            roomCode: code,
            playerId: existing.id,
            sessionId: existing.sessionId,
            reconnected: true,
          });
          broadcastRoomState(room);
          return;
        }
      }

      if (room.status === "playing") {
        sendJson(ws, {
          type: "error",
          message: "That room is already in the middle of a round.",
        });
        return;
      }

      // Check before detaching so a failed join keeps the current seat.
      if (room.players.length >= MAX_PLAYERS) {
        sendJson(ws, {
          type: "error",
          message: `Room is full (max ${MAX_PLAYERS} players).`,
        });
        return;
      }

      if (meta.roomCode) {
        detachSocketFromRoom(ws, { explicitLeave: true });
      }

      const sessionId = providedSession || createSessionId();
      const playerId = createPlayerId();
      const res = room.addPlayer({ id: playerId, sessionId, name: msg.name });
      if (!res.ok) {
        sendJson(ws, { type: "error", message: res.error });
        return;
      }

      meta.roomCode = code;
      meta.playerId = playerId;
      meta.sessionId = sessionId;
      playerSockets.set(socketKey(code, playerId), ws);

      sendJson(ws, {
        type: "joined",
        roomCode: code,
        playerId,
        sessionId,
      });
      broadcastRoomState(room);
      return;
    }

    if (msg.type === "leave_room") {
      detachSocketFromRoom(ws, { explicitLeave: true });
      return;
    }

    // All remaining actions require being in a room.
    if (!meta.roomCode || !meta.playerId) {
      sendJson(ws, { type: "error", message: "You are not in a room." });
      return;
    }
    const room = rooms.get(meta.roomCode);
    if (!room) {
      meta.roomCode = null;
      meta.playerId = null;
      sendJson(ws, { type: "error", message: "Room no longer exists." });
      return;
    }

    let result = { ok: false, error: "Unknown action." };
    switch (msg.type) {
      case "update_settings":
        result = room.updateSettings(meta.playerId, msg.settings);
        break;
      case "add_bot":
        if (meta.playerId !== room.hostId) {
          result = { ok: false, error: "Only the host can add bots." };
        } else {
          result = room.addBot();
        }
        break;
      case "kick_player":
        result = room.kickPlayer(meta.playerId, msg.targetId);
        if (result.ok) {
          const kickedKey = socketKey(room.code, msg.targetId);
          clearDisconnectTimer(room.code, msg.targetId);
          const kickedWs = playerSockets.get(kickedKey);
          playerSockets.delete(kickedKey);
          if (kickedWs) {
            const kickedMeta = socketMeta.get(kickedWs);
            if (kickedMeta) {
              kickedMeta.roomCode = null;
              kickedMeta.playerId = null;
            }
            sendJson(kickedWs, {
              type: "left_room",
              reason: "You were removed by the host.",
            });
            sendJson(kickedWs, { type: "room_list", rooms: getPublicRooms() });
          }
        }
        break;
      case "start_game":
        result = room.startGame(meta.playerId);
        break;
      case "return_to_lobby":
        result = room.returnToLobby(meta.playerId);
        break;
      case "play_card":
        result = room.playCard(meta.playerId, msg.cardId, msg.chosenColor);
        break;
      case "draw_card":
        result = room.drawCard(meta.playerId);
        break;
      case "pass_turn":
        result = room.passTurn(meta.playerId);
        break;
      case "call_uno":
        result = room.callUno(meta.playerId);
        break;
      case "catch_uno":
        result = room.catchUno(meta.playerId, msg.targetId);
        break;
      case "chat": {
        const sender = room.getPlayer(meta.playerId);
        const text = String(msg.text || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 120);
        if (!sender || !text) {
          result = { ok: false, error: "Empty message." };
          break;
        }
        broadcastRoomMessage(room, {
          type: "chat",
          id: crypto.randomBytes(4).toString("hex"),
          senderId: sender.id,
          senderName: sender.name,
          avatarColor: sender.avatarColor,
          text,
          at: Date.now(),
        });
        return;
      }
      default:
        result = { ok: false, error: `Unknown command: ${msg.type}` };
    }

    if (!result.ok) {
      sendJson(ws, { type: "error", message: result.error });
      return;
    }

    broadcastRoomState(room);
  }

  // Periodic turn timeout & idle room cleanup
  const tickTimer = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (
        room.status === "playing" &&
        room.game &&
        room.game.turnEndsAt &&
        now >= room.game.turnEndsAt
      ) {
        const active = room.getCurrentPlayer();
        if (active && !active.isBot) {
          room.handleTurnTimeout();
          broadcastRoomState(room);
        }
      }

      const anyConnectedHuman = room.players.some(
        (p) => !p.isBot && p.connected,
      );
      if (!anyConnectedHuman && now - room.updatedAt > EMPTY_ROOM_TTL_MS) {
        clearBotTimer(code);
        for (const p of room.players) {
          clearDisconnectTimer(code, p.id);
          playerSockets.delete(socketKey(code, p.id));
        }
        rooms.delete(code);
      }
    }
  }, 1000);
  tickTimer.unref?.();

  // HTTP static file + health server
  const server = http.createServer((req, res) => {
    const method = req.method || "GET";
    let urlPath = "/";
    try {
      const parsed = new URL(
        req.url || "/",
        `http://${req.headers.host || "localhost"}`,
      );
      urlPath = decodeURIComponent(parsed.pathname);
    } catch {
      res.writeHead(400);
      res.end("Bad Request");
      return;
    }

    if (urlPath === "/health") {
      let totalPlayers = 0;
      for (const room of rooms.values()) {
        totalPlayers += room.players.filter(
          (p) => !p.isBot && p.connected,
        ).length;
      }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          status: "ok",
          rooms: rooms.size,
          players: totalPlayers,
          uptime: Math.floor(process.uptime()),
        }),
      );
      return;
    }

    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405);
      res.end("Method Not Allowed");
      return;
    }

    const relativePath =
      urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
    const filePath = path.resolve(PUBLIC_DIR, relativePath);

    if (
      !filePath.startsWith(PUBLIC_DIR + path.sep) &&
      filePath !== path.join(PUBLIC_DIR, "index.html")
    ) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.stat(filePath, (err, stat) => {
      const target =
        !err && stat.isFile() ? filePath : path.join(PUBLIC_DIR, "index.html");
      fs.readFile(target, (readErr, data) => {
        if (readErr) {
          res.writeHead(404);
          res.end("Not Found");
          return;
        }
        const ext = path.extname(target).toLowerCase();
        const contentType = MIME_TYPES[ext] || "application/octet-stream";
        const headers = {
          "Content-Type": contentType,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control":
            ext === ".html" ? "no-cache" : "public, max-age=3600",
        };
        res.writeHead(200, headers);
        res.end(method === "HEAD" ? undefined : data);
      });
    });
  });

  const wss = new WSServer(server, { path: "/ws", heartbeatMs });

  wss.on("connection", (ws) => {
    socketMeta.set(ws, { roomCode: null, playerId: null, sessionId: null });
    sendJson(ws, { type: "room_list", rooms: getPublicRooms() });

    ws.on("message", (data) => handleMessage(ws, data));
    ws.on("close", () => {
      detachSocketFromRoom(ws, { explicitLeave: false });
      socketMeta.delete(ws);
    });
  });

  function shutdown() {
    clearInterval(tickTimer);
    for (const timer of botTimers.values()) clearTimeout(timer);
    botTimers.clear();
    for (const timer of disconnectTimers.values()) clearTimeout(timer);
    disconnectTimers.clear();
    wss.closeAll();
    server.close();
  }

  return { server, wss, rooms, shutdown };
}

// Start directly when executed via `node server/index.js`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || "0.0.0.0";
  const { server, shutdown } = createUnoServer();

  server.listen(port, host, () => {
    console.log(`UNO multiplayer server listening on http://localhost:${port}`);
    console.log(`WebSocket endpoint: ws://localhost:${port}/ws`);
  });

  const handleSignal = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    shutdown();
    setTimeout(() => process.exit(0), 250).unref();
  };

  process.on("SIGTERM", () => handleSignal("SIGTERM"));
  process.on("SIGINT", () => handleSignal("SIGINT"));
}
