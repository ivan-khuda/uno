import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnoServer } from '../server/index.js';

function connectClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue = [];
    const waiters = [];

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      const idx = waiters.findIndex((w) => w.predicate(msg));
      if (idx !== -1) {
        const [waiter] = waiters.splice(idx, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(msg);
      } else {
        queue.push(msg);
      }
    });

    const waitFor = (predicate, timeoutMs = 4000) => {
      const found = queue.findIndex(predicate);
      if (found !== -1) {
        const [msg] = queue.splice(found, 1);
        return Promise.resolve(msg);
      }
      return new Promise((res, rej) => {
        const timer = setTimeout(() => {
          const i = waiters.findIndex((w) => w.resolve === res);
          if (i !== -1) waiters.splice(i, 1);
          rej(new Error(`Timed out waiting for WebSocket message after ${timeoutMs}ms`));
        }, timeoutMs);
        waiters.push({ predicate, resolve: res, reject: rej, timer });
      });
    };

    const send = (obj) => ws.send(JSON.stringify(obj));

    const close = () =>
      new Promise((res) => {
        if (ws.readyState === WebSocket.CLOSED) return res();
        ws.addEventListener('close', () => res(), { once: true });
        ws.close();
      });

    ws.addEventListener('open', () => resolve({ ws, send, waitFor, close }), { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
}

test('full WebSocket multiplayer flow: rooms, game start, play/draw, chat, reconnect', async () => {
  const { server, shutdown } = createUnoServer({
    disconnectGraceMs: 5000,
    botThinkMs: 50,
    heartbeatMs: 10000,
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  let c1, c2, c2Reconnected;
  try {
    // Health check endpoint works
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    // Static asset serving works
    const indexRes = await fetch(`${baseUrl}/`);
    assert.equal(indexRes.status, 200);
    const html = await indexRes.text();
    assert.match(html, /UNO Tabletop/);

    // Connect two real WebSocket clients
    c1 = await connectClient(wsUrl);
    c2 = await connectClient(wsUrl);

    // Host creates a public room
    c1.send({ type: 'create_room', name: 'Alice', settings: { isPublic: true, turnTimerSeconds: 0 } });
    const joined1 = await c1.waitFor((m) => m.type === 'joined');
    const state1Lobby = await c1.waitFor((m) => m.type === 'state' && m.state.status === 'lobby');
    assert.equal(state1Lobby.state.roomCode, joined1.roomCode);
    assert.equal(state1Lobby.state.players.length, 1);

    // Second client sees it in room_list and joins
    const roomList = await c2.waitFor(
      (m) => m.type === 'room_list' && m.rooms.some((r) => r.code === joined1.roomCode)
    );
    assert.ok(roomList.rooms.length >= 1);

    c2.send({ type: 'join_room', roomCode: joined1.roomCode, name: 'Bob' });
    const joined2 = await c2.waitFor((m) => m.type === 'joined');
    assert.equal(joined2.roomCode, joined1.roomCode);

    const state2Lobby = await c2.waitFor(
      (m) => m.type === 'state' && m.state.players.length === 2
    );
    assert.equal(state2Lobby.state.you.isHost, false);

    // Chat broadcast works
    c1.send({ type: 'chat', text: 'Ready to lose?' });
    const chat2 = await c2.waitFor((m) => m.type === 'chat' && m.text === 'Ready to lose?');
    assert.equal(chat2.senderName, 'Alice');

    // Host starts the game
    c1.send({ type: 'start_game' });
    const s1 = await c1.waitFor((m) => m.type === 'state' && m.state.status === 'playing');
    const s2 = await c2.waitFor((m) => m.type === 'state' && m.state.status === 'playing');
    assert.equal(s1.state.you.hand.length, 7);
    assert.equal(s2.state.you.hand.length, 7);

    // Take a valid turn (play if playable, otherwise draw)
    const activeClient = s1.state.game.currentPlayerId === s1.state.you.id ? c1 : c2;
    const activeState = activeClient === c1 ? s1.state : s2.state;
    const playableIds = activeState.you.playableCardIds;
    if (playableIds.length > 0) {
      const card = activeState.you.hand.find((c) => c.id === playableIds[0]);
      activeClient.send({
        type: 'play_card',
        cardId: card.id,
        chosenColor: card.color === 'wild' ? 'blue' : undefined,
      });
    } else {
      activeClient.send({ type: 'draw_card' });
    }
    const afterMove = await c1.waitFor((m) => m.type === 'state' && m.state.status === 'playing');
    assert.ok(afterMove.state.game.topCard);

    // Verify Bob disconnects and seamlessly reconnects with sessionId
    await c2.close();
    await c1.waitFor(
      (m) => m.type === 'state' && m.state.players.some((p) => p.name === 'Bob' && !p.connected)
    );

    c2Reconnected = await connectClient(wsUrl);
    c2Reconnected.send({
      type: 'join_room',
      roomCode: joined1.roomCode,
      sessionId: joined2.sessionId,
      name: 'Bob',
    });
    const reJoined = await c2Reconnected.waitFor((m) => m.type === 'joined');
    assert.equal(reJoined.reconnected, true);
    assert.equal(reJoined.playerId, joined2.playerId);

    const resumedState = await c2Reconnected.waitFor(
      (m) => m.type === 'state' && m.state.status === 'playing'
    );
    assert.equal(resumedState.state.you.id, joined2.playerId);
    assert.ok(resumedState.state.you.hand.length >= 6);
  } finally {
    await Promise.all([
      c1?.close(),
      c2?.close(),
      c2Reconnected?.close(),
    ]);
    shutdown();
  }
});

test('bot fills seat and plays automatically in room', async () => {
  const { server, shutdown } = createUnoServer({
    botThinkMs: 40,
    heartbeatMs: 10000,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  let c1;
  try {
    c1 = await connectClient(wsUrl);
    c1.send({ type: 'create_room', name: 'SoloHost', settings: { turnTimerSeconds: 0 } });
    await c1.waitFor((m) => m.type === 'joined');

    c1.send({ type: 'add_bot' });
    const withBot = await c1.waitFor((m) => m.type === 'state' && m.state.players.length === 2);
    assert.equal(withBot.state.players[1].isBot, true);

    c1.send({ type: 'start_game' });
    const playing = await c1.waitFor((m) => m.type === 'state' && m.state.status === 'playing');
    const prevEventId = playing.state.lastEvent?.id;

    // If it's host's turn, draw so bot gets a turn
    if (playing.state.game.currentPlayerId === playing.state.you.id) {
      c1.send({ type: 'draw_card' });
      const next = await c1.waitFor((m) => m.type === 'state' && m.state.lastEvent?.id !== prevEventId);
      if (next.state.you.canPass) {
        c1.send({ type: 'pass_turn' });
      }
    }

    // Wait for bot to act automatically
    const afterBot = await c1.waitFor(
      (m) =>
        m.type === 'state' &&
        (m.state.status === 'finished' ||
          m.state.game?.currentPlayerId === m.state.you.id) &&
        m.state.logs.some((l) => l.text.includes('(Bot)'))
    );
    assert.ok(afterBot.state.logs.some((l) => l.text.includes('(Bot)')));
  } finally {
    await c1?.close();
    shutdown();
  }
});

test('resuming a session elsewhere closes the old socket with code 4001', async () => {
  const { server, shutdown } = createUnoServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const wsUrl = `ws://127.0.0.1:${server.address().port}/ws`;

  let c1, c2;
  try {
    c1 = await connectClient(wsUrl);
    c1.send({ type: 'create_room', name: 'Alice' });
    const { roomCode, sessionId } = await c1.waitFor((m) => m.type === 'joined');
    const closed = new Promise((res) => c1.ws.addEventListener('close', res, { once: true }));

    c2 = await connectClient(wsUrl);
    c2.send({ type: 'join_room', roomCode, sessionId });
    await c2.waitFor((m) => m.type === 'joined' && m.reconnected);
    assert.equal((await closed).code, 4001);
  } finally {
    await Promise.all([c1?.close(), c2?.close()]);
    shutdown();
  }
});

test('failing to join a full room keeps the current seat', async () => {
  const { server, rooms, shutdown } = createUnoServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const wsUrl = `ws://127.0.0.1:${server.address().port}/ws`;

  let c1, c2;
  try {
    c1 = await connectClient(wsUrl);
    c1.send({ type: 'create_room', name: 'Alice' });
    const full = await c1.waitFor((m) => m.type === 'joined');
    for (let i = 0; i < 9; i++) rooms.get(full.roomCode).addBot();

    c2 = await connectClient(wsUrl);
    c2.send({ type: 'create_room', name: 'Bob' });
    const own = await c2.waitFor((m) => m.type === 'joined');
    c2.send({ type: 'join_room', roomCode: full.roomCode });
    const err = await c2.waitFor((m) => m.type === 'error');
    assert.match(err.message, /Room is full/);
    assert.ok(rooms.get(own.roomCode)?.getPlayer(own.playerId));
  } finally {
    await Promise.all([c1?.close(), c2?.close()]);
    shutdown();
  }
});
