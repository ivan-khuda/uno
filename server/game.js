import crypto from "node:crypto";

export const COLORS = ["red", "yellow", "green", "blue"];
export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 2;

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const AVATAR_COLORS = [
  "#e63946",
  "#f4a261",
  "#2a9d8f",
  "#457b9d",
  "#9b5de5",
  "#00b4d8",
  "#f15bb5",
  "#8ac926",
  "#ff7b00",
  "#5e60ce",
];

export const DEFAULT_SETTINGS = {
  isPublic: true,
  stacking: true,
  drawUntilPlayable: false,
  turnTimerSeconds: 30,
};

function defaultRandomInt(max) {
  return crypto.randomInt(0, max);
}

export function shuffle(list, randomInt = defaultRandomInt) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateRoomCode(existingCodes = new Set()) {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < 5; i++) {
      code +=
        ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase().slice(0, 5);
}

export function createDeck(randomInt = defaultRandomInt) {
  const cards = [];
  let seq = 1;
  const push = (color, value) => {
    cards.push({ id: `c${seq++}`, color, value });
  };

  for (const color of COLORS) {
    push(color, "0");
    for (let n = 1; n <= 9; n++) {
      const val = String(n);
      push(color, val);
      push(color, val);
    }
    for (let i = 0; i < 2; i++) {
      push(color, "skip");
      push(color, "reverse");
      push(color, "draw2");
    }
  }

  for (let i = 0; i < 4; i++) {
    push("wild", "wild");
    push("wild", "wild4");
  }

  return shuffle(cards, randomInt);
}

export function cardPoints(card) {
  if (!card) return 0;
  if (card.value === "wild" || card.value === "wild4") return 50;
  if (
    card.value === "skip" ||
    card.value === "reverse" ||
    card.value === "draw2"
  )
    return 20;
  const n = Number(card.value);
  return Number.isNaN(n) ? 0 : n;
}

export function sanitizeName(name) {
  const cleaned = String(name ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
  return cleaned || "Player";
}

export function sanitizeSettings(patch = {}, current = DEFAULT_SETTINGS) {
  const next = { ...current };
  if (typeof patch.isPublic === "boolean") next.isPublic = patch.isPublic;
  if (typeof patch.stacking === "boolean") next.stacking = patch.stacking;
  if (typeof patch.drawUntilPlayable === "boolean") {
    next.drawUntilPlayable = patch.drawUntilPlayable;
  }
  if (patch.turnTimerSeconds !== undefined) {
    const allowed = new Set([0, 20, 30, 45]);
    const num = Number(patch.turnTimerSeconds);
    if (allowed.has(num)) next.turnTimerSeconds = num;
  }
  return next;
}

export function formatCardLabel(card) {
  if (!card) return "";
  const colorName =
    card.color === "wild"
      ? "Wild"
      : card.color[0].toUpperCase() + card.color.slice(1);
  if (card.value === "draw2") return `${colorName} +2`;
  if (card.value === "wild4") return "Wild +4";
  if (card.value === "wild") return "Wild";
  if (card.value === "skip") return `${colorName} Skip`;
  if (card.value === "reverse") return `${colorName} Reverse`;
  return `${colorName} ${card.value}`;
}

export function getTopCard(game) {
  if (!game || game.discardPile.length === 0) return null;
  return game.discardPile[game.discardPile.length - 1];
}

export function canPlayCard(card, game, settings) {
  if (!card || !game) return false;
  const top = getTopCard(game);
  if (!top) return true;

  if (game.pendingDraw > 0) {
    if (!settings.stacking) return false;
    if (game.pendingDrawType === "draw2") {
      return card.value === "draw2" || card.value === "wild4";
    }
    if (game.pendingDrawType === "wild4") {
      return card.value === "wild4";
    }
    return false;
  }

  if (game.drawnPlayableCardId && card.id !== game.drawnPlayableCardId) {
    return false;
  }

  if (card.color === "wild") return true;
  if (card.color === game.currentColor) return true;
  if (card.value === top.value) return true;
  return false;
}

export class UnoRoom {
  constructor(code, hostPlayer, settings = {}, randomInt = defaultRandomInt) {
    this.code = code;
    this.randomInt = randomInt;
    this.status = "lobby"; // 'lobby' | 'playing' | 'finished'
    this.settings = sanitizeSettings(settings, DEFAULT_SETTINGS);
    this.players = [];
    this.hostId = hostPlayer.id;
    this.game = null;
    this.roundNumber = 0;
    this.roundResult = null;
    this.logs = [];
    this.lastEvent = null;
    this.eventSeq = 0;
    this.createdAt = Date.now();
    this.updatedAt = Date.now();
    this.botSeq = 1;

    this.addPlayer(hostPlayer);
  }

  getPlayer(playerId) {
    return this.players.find((p) => p.id === playerId) || null;
  }

  getPlayerBySession(sessionId) {
    return this.players.find((p) => p.sessionId === sessionId) || null;
  }

  getCurrentPlayer() {
    if (this.status !== "playing" || !this.game || this.players.length === 0)
      return null;
    return this.players[this.game.currentIndex] || null;
  }

  addLog(text, kind = "info") {
    this.logs.push({ id: ++this.eventSeq, text, kind, at: Date.now() });
    if (this.logs.length > 35) this.logs.shift();
  }

  setLastEvent(type, label, extra = {}) {
    this.lastEvent = { id: ++this.eventSeq, type, label, ...extra };
    this.updatedAt = Date.now();
  }

  addPlayer({ id, sessionId, name, isBot = false }) {
    if (this.players.length >= MAX_PLAYERS) {
      return { ok: false, error: "Room is full (max 10 players)." };
    }
    const usedColors = new Set(this.players.map((p) => p.avatarColor));
    const avatarColor =
      AVATAR_COLORS.find((c) => !usedColors.has(c)) ||
      AVATAR_COLORS[this.players.length % AVATAR_COLORS.length];

    const player = {
      id,
      sessionId,
      name: sanitizeName(name),
      avatarColor,
      isBot: Boolean(isBot),
      connected: true,
      disconnectedAt: null,
      hand: [],
      calledUno: false,
      score: 0,
      wins: 0,
    };

    this.players.push(player);
    this.updatedAt = Date.now();
    this.addLog(`${player.name} joined the room.`, "join");
    return { ok: true, player };
  }

  addBot() {
    console.log("here");
    if (this.status === "playing") {
      return { ok: false, error: "Cannot add bots mid-round." };
    }
    if (this.players.length >= MAX_PLAYERS) {
      return { ok: false, error: "Room is full." };
    }
    const botNames = [
      "Nova",
      "Pip",
      "Echo",
      "Zed",
      "Milo",
      "Luna",
      "Koda",
      "Vex",
      "Sora",
    ];
    const existingNames = new Set(this.players.map((p) => p.name));
    const name =
      botNames.find((n) => !existingNames.has(`${n} (Bot)`)) ||
      `Bot ${this.botSeq}`;
    const id = `bot_${this.botSeq++}_${crypto.randomBytes(3).toString("hex")}`;
    return this.addPlayer({
      id,
      sessionId: `bot_session_${id}`,
      name: `${name} (Bot)`,
      isBot: true,
    });
  }

  updateSettings(requesterId, patch) {
    if (requesterId !== this.hostId) {
      return { ok: false, error: "Only the host can change room settings." };
    }
    if (this.status === "playing") {
      return { ok: false, error: "Cannot change settings during a round." };
    }
    this.settings = sanitizeSettings(patch, this.settings);
    this.updatedAt = Date.now();
    return { ok: true, settings: this.settings };
  }

  kickPlayer(requesterId, targetId) {
    if (requesterId !== this.hostId) {
      return { ok: false, error: "Only the host can kick players." };
    }
    if (targetId === requesterId) {
      return { ok: false, error: "You cannot kick yourself." };
    }
    if (this.status === "playing") {
      return { ok: false, error: "Cannot kick players during a round." };
    }
    return this.removePlayer(targetId, "was kicked by the host.");
  }

  removePlayer(playerId, reason = "left the room.") {
    const idx = this.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return { ok: false, error: "Player not found." };

    const [removed] = this.players.splice(idx, 1);
    this.addLog(`${removed.name} ${reason}`, "leave");
    this.updatedAt = Date.now();

    if (this.hostId === playerId) {
      const nextHuman =
        this.players.find((p) => !p.isBot) || this.players[0] || null;
      this.hostId = nextHuman ? nextHuman.id : null;
      if (nextHuman) {
        this.addLog(`${nextHuman.name} is now the host.`, "info");
      }
    }

    if (this.status === "playing" && this.game) {
      if (removed.hand.length > 0) {
        this.game.drawPile = shuffle(
          this.game.drawPile.concat(removed.hand),
          this.randomInt,
        );
        removed.hand = [];
      }

      if (this.players.length < MIN_PLAYERS) {
        this.status = "lobby";
        this.game = null;
        this.roundResult = null;
        this.addLog("Not enough players — returned to lobby.", "warn");
        this.setLastEvent("info", "Round ended: not enough players");
        return { ok: true, removed, roundAborted: true };
      }

      if (idx < this.game.currentIndex) {
        this.game.currentIndex -= 1;
      } else if (idx === this.game.currentIndex) {
        this.game.drawnPlayableCardId = null;
        // Clockwise, the next player has shifted into the removed seat.
        const n = this.players.length;
        this.game.currentIndex =
          this.game.direction === 1 ? idx % n : (idx - 1 + n) % n;
        this.#resetTurnDeadline();
      }
    }

    return { ok: true, removed, roundAborted: false };
  }

  #drawOneCard() {
    if (!this.game) return null;
    if (this.game.drawPile.length === 0) {
      if (this.game.discardPile.length <= 1) return null;
      const top = this.game.discardPile.pop();
      this.game.drawPile = shuffle(this.game.discardPile, this.randomInt);
      this.game.discardPile = [top];
      this.addLog("Reshuffled the discard pile into the deck.", "info");
    }
    return this.game.drawPile.pop() || null;
  }

  #advanceIndex(steps = 1) {
    const n = this.players.length;
    if (n === 0) return;
    this.game.currentIndex =
      (((this.game.currentIndex + this.game.direction * steps) % n) + n) % n;
    this.game.drawnPlayableCardId = null;
    this.#resetTurnDeadline();
  }

  #resetTurnDeadline() {
    if (!this.game) return;
    const secs = this.settings.turnTimerSeconds;
    this.game.turnEndsAt = secs > 0 ? Date.now() + secs * 1000 : null;
  }

  startGame(requesterId) {
    if (requesterId && requesterId !== this.hostId) {
      return { ok: false, error: "Only the host can start the game." };
    }
    if (this.players.length < MIN_PLAYERS) {
      return { ok: false, error: "Need at least 2 players to start." };
    }
    if (this.status === "playing") {
      return { ok: false, error: "Game is already in progress." };
    }

    const deck = createDeck(this.randomInt);
    for (const p of this.players) {
      p.hand = [];
      p.calledUno = false;
    }

    for (let c = 0; c < 7; c++) {
      for (const p of this.players) {
        p.hand.push(deck.pop());
      }
    }

    // Flip opening card; official rule forbids starting on Wild Draw Four.
    let opening = deck.pop();
    while (opening && opening.value === "wild4") {
      const insertAt = this.randomInt(deck.length + 1);
      deck.splice(insertAt, 0, opening);
      opening = deck.pop();
    }

    const initialColor =
      opening.color === "wild"
        ? COLORS[this.randomInt(COLORS.length)]
        : opening.color;

    this.roundNumber += 1;
    this.status = "playing";
    this.roundResult = null;
    this.game = {
      drawPile: deck,
      discardPile: [opening],
      currentColor: initialColor,
      direction: 1,
      currentIndex: 0,
      pendingDraw: 0,
      pendingDrawType: null,
      drawnPlayableCardId: null,
      turnEndsAt: null,
    };

    const openingText =
      opening.color === "wild"
        ? `Opening card is Wild — color is ${initialColor.toUpperCase()}!`
        : `Opening card is ${formatCardLabel(opening)}.`;
    this.addLog(`Round ${this.roundNumber} started! ${openingText}`, "start");
    this.setLastEvent("start", `Round ${this.roundNumber}!`, {
      color: initialColor,
    });

    const first = this.players[0];
    if (opening.value === "skip") {
      this.addLog(`${first.name} is skipped by the opening card!`, "action");
      this.setLastEvent("skip", `${first.name} SKIPPED!`);
      this.#advanceIndex(1);
    } else if (opening.value === "reverse") {
      this.game.direction = -1;
      this.addLog("Opening Reverse! Direction is counter-clockwise.", "action");
      this.setLastEvent("reverse", "REVERSE!");
      if (this.players.length > 2) {
        this.game.currentIndex = this.players.length - 1;
      }
      this.#resetTurnDeadline();
    } else if (opening.value === "draw2") {
      if (this.settings.stacking) {
        this.game.pendingDraw = 2;
        this.game.pendingDrawType = "draw2";
        this.addLog(
          `${first.name} faces an opening +2 (stack or draw)!`,
          "action",
        );
        this.setLastEvent("draw2", "OPENING +2!");
        this.#resetTurnDeadline();
      } else {
        this.#forceDraw(first, 2);
        this.addLog(`${first.name} draws 2 and is skipped!`, "action");
        this.setLastEvent("draw2", `${first.name} +2`);
        this.#advanceIndex(1);
      }
    } else {
      this.#resetTurnDeadline();
    }

    return { ok: true };
  }

  returnToLobby(requesterId) {
    if (requesterId && requesterId !== this.hostId) {
      return { ok: false, error: "Only the host can return to the lobby." };
    }
    this.status = "lobby";
    this.game = null;
    this.roundResult = null;
    for (const p of this.players) {
      p.hand = [];
      p.calledUno = false;
    }
    this.addLog("Returned to the room lobby.", "info");
    this.setLastEvent("info", "Back in lobby");
    return { ok: true };
  }

  #forceDraw(player, count) {
    let drawn = 0;
    for (let i = 0; i < count; i++) {
      const card = this.#drawOneCard();
      if (!card) break;
      player.hand.push(card);
      drawn += 1;
    }
    if (drawn > 0) player.calledUno = false;
    return drawn;
  }

  playCard(playerId, cardId, chosenColor = null) {
    if (this.status !== "playing" || !this.game) {
      return { ok: false, error: "Game is not active." };
    }
    const current = this.getCurrentPlayer();
    if (!current || current.id !== playerId) {
      return { ok: false, error: "It is not your turn." };
    }

    const cardIdx = current.hand.findIndex((c) => c.id === cardId);
    if (cardIdx === -1) {
      return { ok: false, error: "Card not found in your hand." };
    }
    const card = current.hand[cardIdx];

    if (!canPlayCard(card, this.game, this.settings)) {
      return { ok: false, error: "That card cannot be played right now." };
    }

    let nextColor = card.color;
    if (card.color === "wild") {
      if (!COLORS.includes(chosenColor)) {
        return {
          ok: false,
          error: "Please pick a valid color for the Wild card.",
        };
      }
      nextColor = chosenColor;
    }

    // Commit move
    current.hand.splice(cardIdx, 1);
    this.game.discardPile.push(card);
    this.game.currentColor = nextColor;
    this.game.drawnPlayableCardId = null;

    const cardDesc =
      card.color === "wild"
        ? `${formatCardLabel(card)} → ${nextColor.toUpperCase()}`
        : formatCardLabel(card);
    this.addLog(`${current.name} played ${cardDesc}.`, "play");

    // Win check
    if (current.hand.length === 0) {
      let roundPoints = 0;
      const breakdown = this.players.map((p) => {
        const pts =
          p.id === current.id
            ? 0
            : p.hand.reduce((s, c) => s + cardPoints(c), 0);
        roundPoints += pts;
        return {
          id: p.id,
          name: p.name,
          avatarColor: p.avatarColor,
          isBot: p.isBot,
          cardsLeft: p.hand.length,
          roundPoints: pts,
        };
      });

      current.score += roundPoints;
      current.wins += 1;
      this.status = "finished";
      this.game.turnEndsAt = null;
      this.roundResult = {
        roundNumber: this.roundNumber,
        winnerId: current.id,
        winnerName: current.name,
        winnerAvatarColor: current.avatarColor,
        pointsEarned: roundPoints,
        winningCard: card,
        breakdown,
      };
      this.addLog(
        `${current.name} won Round ${this.roundNumber} (+${roundPoints} pts)!`,
        "win",
      );
      this.setLastEvent("win", `${current.name} WINS!`, {
        winnerId: current.id,
      });
      return { ok: true, won: true, card };
    }

    // UNO state update: keep pre-armed calledUno only when dropping to 1 card.
    if (current.hand.length !== 1) {
      current.calledUno = false;
    }

    // Special card effects
    if (card.value === "skip") {
      const skipped =
        this.players[
          (((this.game.currentIndex + this.game.direction) %
            this.players.length) +
            this.players.length) %
            this.players.length
        ];
      this.addLog(`${skipped.name} is skipped!`, "action");
      this.setLastEvent("skip", `SKIP ${skipped.name}!`, { color: nextColor });
      this.#advanceIndex(2);
    } else if (card.value === "reverse") {
      this.game.direction *= -1;
      if (this.players.length === 2) {
        this.addLog(
          `Reverse acts as Skip — ${current.name} goes again!`,
          "action",
        );
        this.setLastEvent("reverse", "REVERSE → AGAIN!", { color: nextColor });
        this.#advanceIndex(2);
      } else {
        const dirLabel =
          this.game.direction === 1 ? "clockwise" : "counter-clockwise";
        this.addLog(`Direction reversed (${dirLabel})!`, "action");
        this.setLastEvent("reverse", "REVERSE!", { color: nextColor });
        this.#advanceIndex(1);
      }
    } else if (card.value === "draw2") {
      if (this.settings.stacking) {
        this.game.pendingDraw += 2;
        this.game.pendingDrawType = "draw2";
        this.addLog(`Draw stack is now +${this.game.pendingDraw}!`, "action");
        this.setLastEvent("draw2", `+${this.game.pendingDraw} STACK!`, {
          color: nextColor,
        });
        this.#advanceIndex(1);
      } else {
        const targetIdx =
          (((this.game.currentIndex + this.game.direction) %
            this.players.length) +
            this.players.length) %
          this.players.length;
        const target = this.players[targetIdx];
        const got = this.#forceDraw(target, 2);
        this.addLog(`${target.name} drew ${got} and was skipped!`, "action");
        this.setLastEvent("draw2", `${target.name} +${got}!`, {
          color: nextColor,
        });
        this.#advanceIndex(2);
      }
    } else if (card.value === "wild4") {
      if (this.settings.stacking) {
        this.game.pendingDraw += 4;
        this.game.pendingDrawType = "wild4";
        this.addLog(
          `Draw stack is now +${this.game.pendingDraw}! Color: ${nextColor.toUpperCase()}.`,
          "action",
        );
        this.setLastEvent("wild4", `+${this.game.pendingDraw} WILD!`, {
          color: nextColor,
        });
        this.#advanceIndex(1);
      } else {
        const targetIdx =
          (((this.game.currentIndex + this.game.direction) %
            this.players.length) +
            this.players.length) %
          this.players.length;
        const target = this.players[targetIdx];
        const got = this.#forceDraw(target, 4);
        this.addLog(
          `${target.name} drew ${got} and was skipped! Color: ${nextColor.toUpperCase()}.`,
          "action",
        );
        this.setLastEvent("wild4", `${target.name} +${got}!`, {
          color: nextColor,
        });
        this.#advanceIndex(2);
      }
    } else if (card.value === "wild") {
      this.setLastEvent("wild", `${nextColor.toUpperCase()}!`, {
        color: nextColor,
      });
      this.#advanceIndex(1);
    } else {
      this.setLastEvent("play", cardDesc, { color: nextColor });
      this.#advanceIndex(1);
    }

    return { ok: true, won: false, card };
  }

  drawCard(playerId) {
    if (this.status !== "playing" || !this.game) {
      return { ok: false, error: "Game is not active." };
    }
    const current = this.getCurrentPlayer();
    if (!current || current.id !== playerId) {
      return { ok: false, error: "It is not your turn." };
    }
    if (this.game.drawnPlayableCardId) {
      return { ok: false, error: "Play the drawn card or pass your turn." };
    }

    // Resolving a penalty stack (+2 / +4)
    if (this.game.pendingDraw > 0) {
      const penalty = this.game.pendingDraw;
      const drawn = this.#forceDraw(current, penalty);
      this.game.pendingDraw = 0;
      this.game.pendingDrawType = null;
      this.addLog(`${current.name} drew ${drawn} penalty cards!`, "action");
      this.setLastEvent("penalty", `${current.name} +${drawn}!`);
      this.#advanceIndex(1);
      return { ok: true, drawnCount: drawn, canPlayDrawn: false };
    }

    if (this.settings.drawUntilPlayable) {
      let drawnCount = 0;
      let playableCard = null;
      while (true) {
        const card = this.#drawOneCard();
        if (!card) break;
        current.hand.push(card);
        current.calledUno = false;
        drawnCount += 1;
        if (canPlayCard(card, this.game, this.settings)) {
          playableCard = card;
          break;
        }
      }

      if (playableCard) {
        this.game.drawnPlayableCardId = playableCard.id;
        this.addLog(
          `${current.name} drew ${drawnCount} card${drawnCount === 1 ? "" : "s"} (playable!).`,
          "draw",
        );
        this.setLastEvent("draw", `${current.name} drew ${drawnCount}`);
        this.#resetTurnDeadline();
        return {
          ok: true,
          drawnCount,
          canPlayDrawn: true,
          drawnCard: playableCard,
        };
      }

      this.addLog(
        `${current.name} drew ${drawnCount} card${drawnCount === 1 ? "" : "s"} and passed.`,
        "draw",
      );
      this.setLastEvent("draw", `${current.name} drew ${drawnCount}`);
      this.#advanceIndex(1);
      return { ok: true, drawnCount, canPlayDrawn: false };
    }

    // Standard single draw
    const card = this.#drawOneCard();
    if (!card) {
      this.addLog(`Deck empty — ${current.name} passes.`, "draw");
      this.#advanceIndex(1);
      return { ok: true, drawnCount: 0, canPlayDrawn: false };
    }

    current.hand.push(card);
    current.calledUno = false;

    if (canPlayCard(card, this.game, this.settings)) {
      this.game.drawnPlayableCardId = card.id;
      this.addLog(`${current.name} drew a card.`, "draw");
      this.setLastEvent("draw", `${current.name} drew 1`);
      this.#resetTurnDeadline();
      return { ok: true, drawnCount: 1, canPlayDrawn: true, drawnCard: card };
    }

    this.addLog(`${current.name} drew a card and passed.`, "draw");
    this.setLastEvent("draw", `${current.name} drew 1`);
    this.#advanceIndex(1);
    return { ok: true, drawnCount: 1, canPlayDrawn: false };
  }

  passTurn(playerId) {
    if (this.status !== "playing" || !this.game) {
      return { ok: false, error: "Game is not active." };
    }
    const current = this.getCurrentPlayer();
    if (!current || current.id !== playerId) {
      return { ok: false, error: "It is not your turn." };
    }
    if (!this.game.drawnPlayableCardId) {
      return { ok: false, error: "You must draw a card first." };
    }

    this.addLog(`${current.name} kept the drawn card and passed.`, "draw");
    this.#advanceIndex(1);
    return { ok: true };
  }

  callUno(playerId) {
    if (this.status !== "playing" || !this.game) {
      return { ok: false, error: "Game is not active." };
    }
    const player = this.getPlayer(playerId);
    if (!player) return { ok: false, error: "Player not found." };

    const isMyTurn = this.getCurrentPlayer()?.id === playerId;
    const eligible =
      player.hand.length === 1 || (player.hand.length === 2 && isMyTurn);
    if (!eligible) {
      return {
        ok: false,
        error: "You can only call UNO with 1 card (or 2 on your turn).",
      };
    }
    if (player.calledUno) {
      return { ok: true, already: true };
    }

    player.calledUno = true;
    this.addLog(`${player.name} shouted UNO!`, "uno");
    this.setLastEvent("uno", `${player.name}: UNO!`, { playerId: player.id });
    return { ok: true };
  }

  catchUno(callerId, targetId) {
    if (this.status !== "playing" || !this.game) {
      return { ok: false, error: "Game is not active." };
    }
    const caller = this.getPlayer(callerId);
    const target = this.getPlayer(targetId);
    if (!caller || !target) return { ok: false, error: "Player not found." };
    if (caller.id === target.id) {
      return { ok: false, error: "You cannot catch yourself." };
    }
    if (target.hand.length !== 1 || target.calledUno) {
      return {
        ok: false,
        error: `${target.name} is not vulnerable to a UNO catch.`,
      };
    }

    const drawn = this.#forceDraw(target, 2);
    this.addLog(
      `${caller.name} caught ${target.name} without UNO (+${drawn} penalty)!`,
      "uno",
    );
    this.setLastEvent("caught", `CAUGHT ${target.name}! +${drawn}`, {
      callerId: caller.id,
      targetId: target.id,
    });
    return { ok: true, drawn };
  }

  handleTurnTimeout() {
    if (this.status !== "playing" || !this.game) return false;
    const current = this.getCurrentPlayer();
    if (!current) return false;

    if (this.game.drawnPlayableCardId) {
      this.addLog(`${current.name} timed out — kept drawn card.`, "warn");
      this.#advanceIndex(1);
      return true;
    }

    this.addLog(`${current.name} timed out — auto-drawing.`, "warn");
    const result = this.drawCard(current.id);
    if (result.ok && result.canPlayDrawn) {
      this.passTurn(current.id);
    }
    return true;
  }

  chooseBotAction(botId) {
    if (this.status !== "playing" || !this.game) return null;
    const bot = this.getPlayer(botId);
    if (!bot || !bot.isBot) return null;
    const current = this.getCurrentPlayer();
    if (!current || current.id !== botId) return null;

    const playable = bot.hand.filter((c) =>
      canPlayCard(c, this.game, this.settings),
    );
    if (playable.length === 0) {
      if (this.game.drawnPlayableCardId) return { action: "pass" };
      return { action: "draw" };
    }

    // Prefer non-wild cards first so wilds are saved; slightly prefer matching action/draw cards.
    playable.sort((a, b) => {
      const score = (c) => {
        if (c.value === "wild4") return 0;
        if (c.value === "wild") return 1;
        if (c.value === "draw2" || c.value === "skip" || c.value === "reverse")
          return 3;
        return 2;
      };
      return score(b) - score(a);
    });

    const chosen = playable[0];
    let chosenColor = null;
    if (chosen.color === "wild") {
      const counts = { red: 0, yellow: 0, green: 0, blue: 0 };
      for (const c of bot.hand) {
        if (counts[c.color] !== undefined) counts[c.color] += 1;
      }
      chosenColor = COLORS.slice().sort((a, b) => counts[b] - counts[a])[0];
    }

    return {
      action: "play",
      cardId: chosen.id,
      chosenColor,
      callUnoFirst: bot.hand.length === 2,
    };
  }

  getSummary() {
    return {
      code: this.code,
      status: this.status,
      playerCount: this.players.length,
      maxPlayers: MAX_PLAYERS,
      hostName: this.getPlayer(this.hostId)?.name || "Host",
      settings: {
        stacking: this.settings.stacking,
        drawUntilPlayable: this.settings.drawUntilPlayable,
        turnTimerSeconds: this.settings.turnTimerSeconds,
      },
    };
  }

  getStateForPlayer(viewerId) {
    const viewer = this.getPlayer(viewerId);
    const current = this.getCurrentPlayer();
    const topCard = this.game ? getTopCard(this.game) : null;
    const isMyTurn = Boolean(viewer && current && viewer.id === current.id);

    const playableCardIds =
      isMyTurn && this.status === "playing" && this.game
        ? viewer.hand
            .filter((c) => canPlayCard(c, this.game, this.settings))
            .map((c) => c.id)
        : [];

    const recentDiscards = this.game ? this.game.discardPile.slice(-4) : [];

    return {
      roomCode: this.code,
      status: this.status,
      hostId: this.hostId,
      roundNumber: this.roundNumber,
      settings: { ...this.settings },
      you: viewer
        ? {
            id: viewer.id,
            name: viewer.name,
            avatarColor: viewer.avatarColor,
            isHost: viewer.id === this.hostId,
            calledUno: viewer.calledUno,
            hand: viewer.hand,
            playableCardIds,
            canCallUno:
              this.status === "playing" &&
              !viewer.calledUno &&
              (viewer.hand.length === 1 ||
                (viewer.hand.length === 2 && isMyTurn)),
            mustDrawOrStack: Boolean(
              isMyTurn && this.game && this.game.pendingDraw > 0,
            ),
            canPass: Boolean(
              isMyTurn && this.game && this.game.drawnPlayableCardId,
            ),
            drawnPlayableCardId:
              isMyTurn && this.game ? this.game.drawnPlayableCardId : null,
          }
        : null,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarColor: p.avatarColor,
        isBot: p.isBot,
        isHost: p.id === this.hostId,
        connected: p.connected,
        handCount: p.hand.length,
        calledUno: p.calledUno,
        unoVulnerable:
          this.status === "playing" && p.hand.length === 1 && !p.calledUno,
        score: p.score,
        wins: p.wins,
      })),
      game: this.game
        ? {
            topCard,
            recentDiscards,
            currentColor: this.game.currentColor,
            direction: this.game.direction,
            currentPlayerId: current ? current.id : null,
            drawCount: this.game.drawPile.length,
            pendingDraw: this.game.pendingDraw,
            pendingDrawType: this.game.pendingDrawType,
            turnEndsAt: this.game.turnEndsAt,
          }
        : null,
      roundResult: this.roundResult,
      lastEvent: this.lastEvent,
      logs: this.logs.slice(-12),
      serverTime: Date.now(),
    };
  }
}
