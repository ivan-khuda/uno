import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeck,
  cardPoints,
  canPlayCard,
  UnoRoom,
} from '../server/game.js';

function makeRoom(playerCount = 3, settings = {}) {
  const room = new UnoRoom(
    'ABCDE',
    { id: 'p1', sessionId: 's1', name: 'Alice' },
    settings,
    () => 0
  );
  for (let i = 2; i <= playerCount; i++) {
    room.addPlayer({ id: `p${i}`, sessionId: `s${i}`, name: `Player ${i}` });
  }
  return room;
}

test('standard UNO deck has 108 valid cards with expected distribution', () => {
  const deck = createDeck();
  assert.equal(deck.length, 108);

  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 108);

  for (const color of ['red', 'yellow', 'green', 'blue']) {
    const colorCards = deck.filter((c) => c.color === color);
    assert.equal(colorCards.length, 25);
    assert.equal(colorCards.filter((c) => c.value === '0').length, 1);
    assert.equal(colorCards.filter((c) => c.value === 'skip').length, 2);
    assert.equal(colorCards.filter((c) => c.value === 'reverse').length, 2);
    assert.equal(colorCards.filter((c) => c.value === 'draw2').length, 2);
  }
  assert.equal(deck.filter((c) => c.value === 'wild').length, 4);
  assert.equal(deck.filter((c) => c.value === 'wild4').length, 4);
});

test('cardPoints matches classic UNO scoring', () => {
  assert.equal(cardPoints({ color: 'red', value: '0' }), 0);
  assert.equal(cardPoints({ color: 'blue', value: '9' }), 9);
  assert.equal(cardPoints({ color: 'green', value: 'skip' }), 20);
  assert.equal(cardPoints({ color: 'yellow', value: 'reverse' }), 20);
  assert.equal(cardPoints({ color: 'red', value: 'draw2' }), 20);
  assert.equal(cardPoints({ color: 'wild', value: 'wild' }), 50);
  assert.equal(cardPoints({ color: 'wild', value: 'wild4' }), 50);
});

test('2-player Reverse acts like Skip so player goes again', () => {
  const room = makeRoom(2);
  room.startGame('p1');
  room.game.discardPile = [{ id: 'top', color: 'red', value: '5' }];
  room.game.currentColor = 'red';
  room.game.currentIndex = 0;
  room.players[0].hand = [
    { id: 'rev', color: 'red', value: 'reverse' },
    { id: 'keep', color: 'blue', value: '2' },
  ];

  const res = room.playCard('p1', 'rev');
  assert.equal(res.ok, true);
  assert.equal(room.game.direction, -1);
  assert.equal(room.getCurrentPlayer().id, 'p1');
});

test('stacking +2 onto +2 accumulates penalty and +4 stacks on +2', () => {
  const room = makeRoom(3, { stacking: true });
  room.startGame('p1');
  room.game.discardPile = [{ id: 'top', color: 'green', value: '1' }];
  room.game.currentColor = 'green';
  room.game.currentIndex = 0;
  room.players[0].hand = [
    { id: 'd1', color: 'green', value: 'draw2' },
    { id: 'k1', color: 'red', value: '3' },
  ];
  room.players[1].hand = [
    { id: 'd2', color: 'blue', value: 'draw2' },
    { id: 'k2', color: 'yellow', value: '4' },
  ];
  room.players[2].hand = [
    { id: 'w4', color: 'wild', value: 'wild4' },
    { id: 'k3', color: 'blue', value: '7' },
  ];

  assert.equal(room.playCard('p1', 'd1').ok, true);
  assert.equal(room.game.pendingDraw, 2);
  assert.equal(room.getCurrentPlayer().id, 'p2');

  // Cannot play normal card during pending draw
  assert.equal(canPlayCard(room.players[1].hand[1], room.game, room.settings), false);
  // Can stack +2
  assert.equal(room.playCard('p2', 'd2').ok, true);
  assert.equal(room.game.pendingDraw, 4);
  assert.equal(room.getCurrentPlayer().id, 'p3');

  // Can stack wild4 onto draw2 stack
  assert.equal(room.playCard('p3', 'w4', 'red').ok, true);
  assert.equal(room.game.pendingDraw, 8);
  assert.equal(room.game.currentColor, 'red');
  assert.equal(room.getCurrentPlayer().id, 'p1');

  // p1 draws all 8 penalty cards
  const drawRes = room.drawCard('p1');
  assert.equal(drawRes.ok, true);
  assert.equal(drawRes.drawnCount, 8);
  assert.equal(room.game.pendingDraw, 0);
  assert.equal(room.players[0].hand.length, 9);
  assert.equal(room.getCurrentPlayer().id, 'p2');
});

test('UNO call protects player; forgetting allows catch penalty (+2)', () => {
  const room = makeRoom(2);
  room.startGame('p1');
  room.game.discardPile = [{ id: 'top', color: 'blue', value: '3' }];
  room.game.currentColor = 'blue';
  room.game.currentIndex = 0;

  room.players[0].hand = [
    { id: 'a1', color: 'blue', value: '4' },
    { id: 'a2', color: 'red', value: '9' },
  ];

  // Play down to 1 without calling UNO
  assert.equal(room.playCard('p1', 'a1').ok, true);
  assert.equal(room.players[0].hand.length, 1);
  assert.equal(room.players[0].calledUno, false);

  // p2 catches p1 -> p1 draws 2 penalty cards
  const catchRes = room.catchUno('p2', 'p1');
  assert.equal(catchRes.ok, true);
  assert.equal(catchRes.drawn, 2);
  assert.equal(room.players[0].hand.length, 3);

  // Now test pre-arming UNO when at 2 cards on own turn
  room.game.currentIndex = 0;
  room.game.currentColor = 'red';
  room.game.discardPile = [{ id: 'top2', color: 'red', value: '2' }];
  room.players[0].hand = [
    { id: 'b1', color: 'red', value: '5' },
    { id: 'b2', color: 'green', value: '8' },
  ];
  assert.equal(room.callUno('p1').ok, true);
  assert.equal(room.playCard('p1', 'b1').ok, true);
  assert.equal(room.players[0].calledUno, true);
  assert.equal(room.catchUno('p2', 'p1').ok, false);
});

test('winning round calculates opponent points and updates room scoreboard', () => {
  const room = makeRoom(2);
  room.startGame('p1');
  room.game.discardPile = [{ id: 'top', color: 'yellow', value: '1' }];
  room.game.currentColor = 'yellow';
  room.game.currentIndex = 0;

  room.players[0].hand = [{ id: 'winCard', color: 'yellow', value: '2' }];
  room.players[1].hand = [
    { id: 'opp1', color: 'red', value: '5' },
    { id: 'opp2', color: 'wild', value: 'wild4' },
  ];

  const res = room.playCard('p1', 'winCard');
  assert.equal(res.ok, true);
  assert.equal(res.won, true);
  assert.equal(room.status, 'finished');
  assert.equal(room.roundResult.winnerId, 'p1');
  assert.equal(room.roundResult.pointsEarned, 55);
  assert.equal(room.players[0].score, 55);
  assert.equal(room.players[0].wins, 1);
});

test('opponents never receive hidden hand cards in personalized state', () => {
  const room = makeRoom(2);
  room.startGame('p1');
  const p1View = room.getStateForPlayer('p1');
  assert.equal(p1View.you.hand.length, 7);
  for (const p of p1View.players) {
    assert.equal('hand' in p, false);
    assert.equal(typeof p.handCount, 'number');
  }
});

test('draw pile reshuffles discard pile automatically when exhausted', () => {
  const room = makeRoom(2, { drawUntilPlayable: false });
  room.startGame('p1');
  room.game.drawPile = [];
  room.game.discardPile = [
    { id: 'd1', color: 'red', value: '1' },
    { id: 'd2', color: 'blue', value: '2' },
    { id: 'top', color: 'green', value: '9' },
  ];
  room.game.currentColor = 'green';
  room.game.currentIndex = 0;

  const before = room.players[0].hand.length;
  const res = room.drawCard('p1');
  assert.equal(res.ok, true);
  assert.equal(room.players[0].hand.length, before + 1);
  assert.equal(room.game.discardPile.length, 1);
  assert.equal(room.game.discardPile[0].id, 'top');
});

test('when the current player leaves, the turn follows the play direction', () => {
  const nextAfterLeaving = (leaverIndex, direction) => {
    const room = makeRoom(4);
    room.startGame('p1');
    room.game.currentIndex = leaverIndex;
    room.game.direction = direction;
    room.removePlayer(`p${leaverIndex + 1}`);
    return room.getCurrentPlayer().id;
  };

  assert.equal(nextAfterLeaving(2, 1), 'p4');
  assert.equal(nextAfterLeaving(3, 1), 'p1');
  assert.equal(nextAfterLeaving(2, -1), 'p2');
  assert.equal(nextAfterLeaving(0, -1), 'p4');
});

test('bots get distinct names', () => {
  const room = makeRoom(1);
  for (let i = 0; i < 9; i++) room.addBot();
  assert.equal(new Set(room.players.map((p) => p.name)).size, 10);
});
