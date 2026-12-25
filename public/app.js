import {
  STORAGE_LANG_KEY,
  getInitialLang,
  t,
  tPlural,
  localizeServerMessage,
  localizeLogText,
  localizeEventLabel,
} from '/i18n.js';

// ==================== CONSTANTS & HELPERS ====================
const COLOR_SHAPES = {
  red: '●',
  yellow: '▲',
  green: '◆',
  blue: '■',
  wild: '★',
};

const COLOR_GLOW = {
  red: 'rgba(224, 45, 60, 0.30)',
  yellow: 'rgba(244, 190, 23, 0.24)',
  green: 'rgba(30, 168, 93, 0.28)',
  blue: 'rgba(30, 115, 232, 0.30)',
};

const STORAGE_NAME_KEY = 'uno_player_name';
const STORAGE_SOUND_KEY = 'uno_sound_enabled';
const SESSION_ID_KEY = 'uno_session_id';
const SESSION_ROOM_KEY = 'uno_active_room';

// Sent by the server when another tab resumes this session.
const CLOSE_SESSION_TAKEN_OVER = 4001;

const appState = {
  lang: getInitialLang(),
  connStatus: 'connecting',
  ws: null,
  connected: false,
  reconnectAttempt: 0,
  reconnectTimer: null,
  shouldAutoReconnect: true,
  sessionId: sessionStorage.getItem(SESSION_ID_KEY) || null,
  activeRoomCode: sessionStorage.getItem(SESSION_ROOM_KEY) || null,
  roomState: null,
  openRooms: [],
  pendingWildCardId: null,
  lastEventId: null,
  lastTurnPlayerId: null,
  lastRoundStatus: null,
  clockOffsetMs: 0,
  soundEnabled: localStorage.getItem(STORAGE_SOUND_KEY) !== 'false',
  drawerOpen: false,
  activeDrawerTab: 'chat',
  hasUnreadChat: false,
};

function tr(key, vars) {
  return t(appState.lang, key, vars);
}

// ==================== DOM REFS ====================
const $ = (id) => document.getElementById(id);

const els = {
  tableBg: $('table-bg'),
  connIndicator: $('conn-indicator'),
  connLabel: $('conn-label'),
  topbarRoomBadge: $('topbar-room-badge'),
  topbarCodeText: $('topbar-code-text'),
  topbarCopyCode: $('topbar-copy-code'),
  btnSound: $('btn-sound'),
  btnRules: $('btn-rules'),
  btnChatToggle: $('btn-chat-toggle'),
  chatUnreadDot: $('chat-unread-dot'),
  btnLeaveRoom: $('btn-leave-room'),

  // Views
  viewHome: $('view-home'),
  viewLobby: $('view-lobby'),
  viewGame: $('view-game'),

  // Home
  playerNameInput: $('player-name-input'),
  formCreateRoom: $('form-create-room'),
  createPublic: $('create-public'),
  formJoinRoom: $('form-join-room'),
  joinCodeInput: $('join-code-input'),
  btnRefreshRooms: $('btn-refresh-rooms'),
  openRoomsList: $('open-rooms-list'),

  // Lobby
  lobbyCode: $('lobby-code'),
  lobbyCount: $('lobby-count'),
  btnCopyLink: $('btn-copy-link'),
  btnCopyCode: $('btn-copy-code'),
  btnAddBot: $('btn-add-bot'),
  lobbyPlayersList: $('lobby-players-list'),
  settingsHint: $('settings-hint'),
  settingStacking: $('setting-stacking'),
  settingDrawUntil: $('setting-draw-until'),
  settingPublic: $('setting-public'),
  settingTimer: $('setting-timer'),
  lobbyStatusMsg: $('lobby-status-msg'),
  btnStartGame: $('btn-start-game'),

  // Game table
  opponentsZone: $('opponents-zone'),
  eventCallout: $('event-callout'),
  arenaWrap: $('arena-wrap'),
  btnDrawPile: $('btn-draw-pile'),
  drawCount: $('draw-count'),
  drawHint: $('draw-hint'),
  discardPile: $('discard-pile'),
  activeColorPill: $('active-color-pill'),
  activeColorShape: $('active-color-shape'),
  activeColorLabel: $('active-color-label'),
  pendingBadge: $('pending-badge'),
  turnBanner: $('turn-banner'),
  turnText: $('turn-text'),
  turnTimerPill: $('turn-timer-pill'),
  btnShowResults: $('btn-show-results'),
  btnPass: $('btn-pass'),
  btnUno: $('btn-uno'),
  handTray: $('hand-tray'),

  // Drawer
  sideDrawer: $('side-drawer'),
  tabChat: $('tab-chat'),
  tabLog: $('tab-log'),
  btnDrawerClose: $('btn-drawer-close'),
  drawerChatPanel: $('drawer-chat-panel'),
  drawerLogPanel: $('drawer-log-panel'),
  chatMessages: $('chat-messages'),
  chatForm: $('chat-form'),
  chatInput: $('chat-input'),
  reactHurry: $('react-hurry'),
  logList: $('log-list'),

  // Dialogs
  dialogColor: $('dialog-color'),
  btnColorCancel: $('btn-color-cancel'),
  dialogResults: $('dialog-results'),
  resultsTitle: $('results-title'),
  resultsSub: $('results-sub'),
  resultsTbody: $('results-tbody'),
  btnNextRound: $('btn-next-round'),
  btnBackLobby: $('btn-back-lobby'),
  resultsWaitNote: $('results-wait-note'),
  dialogRules: $('dialog-rules'),
  btnRulesClose: $('btn-rules-close'),

  toastRegion: $('toast-region'),
};

// ==================== I18N ====================
function applyStaticTranslations() {
  document.documentElement.lang = appState.lang;
  document.title = tr('pageTitle');

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = tr(node.dataset.i18n);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.setAttribute('placeholder', tr(node.dataset.i18nPlaceholder));
  });

  document.querySelectorAll('[data-i18n-title]').forEach((node) => {
    node.setAttribute('title', tr(node.dataset.i18nTitle));
  });

  document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
    node.setAttribute('aria-label', tr(node.dataset.i18nAria));
  });

  document.querySelectorAll('[data-timer-sec]').forEach((opt) => {
    opt.textContent = tr('timerSeconds', { n: opt.dataset.timerSec });
  });

  if (els.reactHurry) {
    els.reactHurry.dataset.react = tr('reactHurryText');
  }

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    const active = btn.dataset.lang === appState.lang;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  updateConnectionLabel();
}

function setLanguage(lang) {
  if (lang !== 'en' && lang !== 'uk') return;
  appState.lang = lang;
  localStorage.setItem(STORAGE_LANG_KEY, lang);
  applyStaticTranslations();
  render();
}

// ==================== SOUND SYNTH (Web Audio API) ====================
let audioCtx = null;

function ensureAudio() {
  if (!appState.soundEnabled) return null;
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.08, type = 'triangle', volume = 0.08, delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

const sfx = {
  playCard() {
    playTone(320, 0.07, 'triangle', 0.1);
    playTone(480, 0.06, 'sine', 0.05, 0.02);
  },
  draw() {
    playTone(210, 0.09, 'sine', 0.08);
  },
  special() {
    playTone(440, 0.08, 'triangle', 0.09);
    playTone(620, 0.11, 'triangle', 0.08, 0.05);
  },
  yourTurn() {
    playTone(587, 0.09, 'sine', 0.06);
    playTone(784, 0.12, 'sine', 0.06, 0.07);
  },
  uno() {
    playTone(523, 0.1, 'triangle', 0.1);
    playTone(659, 0.1, 'triangle', 0.1, 0.07);
    playTone(784, 0.16, 'triangle', 0.1, 0.14);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      playTone(f, 0.22, 'triangle', 0.09, i * 0.09);
    });
  },
};

// ==================== UTILITY FUNCTIONS ====================
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function showToast(message, kind = 'info') {
  const toast = el('div', `toast ${kind}`, message);
  els.toastRegion.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 200ms ease';
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}

function getCardDisplay(card) {
  switch (card.value) {
    case 'skip': return { center: '⊘', corner: '⊘', isSymbol: true, label: tr('card_skip') };
    case 'reverse': return { center: '⇄', corner: '⇄', isSymbol: true, label: tr('card_reverse') };
    case 'draw2': return { center: '+2', corner: '+2', isSymbol: true, label: tr('card_draw2') };
    case 'wild': return { center: 'WILD', corner: 'W', isWild: true, label: tr('card_wild') };
    case 'wild4': return { center: '+4', corner: '+4', isWild: true, label: tr('card_wild4') };
    default: return { center: card.value, corner: card.value, isSymbol: false, label: card.value };
  }
}

function cardRotation(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return ((Math.abs(h) % 21) - 10) * 1.1; // -11deg .. +11deg
}

function createCardElement(card) {
  const display = getCardDisplay(card);
  const shape = COLOR_SHAPES[card.color] || '';
  const root = el('div', 'uno-card');
  root.dataset.color = card.color;

  const inner = el('div', 'card-inner');
  inner.appendChild(el('div', 'card-oval'));

  const center = el('div', 'card-center', display.center);
  if (display.isSymbol) center.classList.add('is-symbol');
  if (display.isWild) center.classList.add('is-wild');
  inner.appendChild(center);

  const tl = el('div', 'card-corner top-left');
  tl.appendChild(el('span', '', display.corner));
  if (shape) tl.appendChild(el('span', 'card-shape', shape));

  const br = el('div', 'card-corner bottom-right');
  br.appendChild(el('span', '', display.corner));
  if (shape) br.appendChild(el('span', 'card-shape', shape));

  inner.appendChild(tl);
  inner.appendChild(br);
  root.appendChild(inner);
  return root;
}

function getWsUrl() {
  const params = new URLSearchParams(window.location.search);
  const override = params.get('ws') || window.UNO_WS_URL;
  if (override) return override;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

function getNickname() {
  const raw = els.playerNameInput.value.trim();
  const name = raw || 'Player';
  localStorage.setItem(STORAGE_NAME_KEY, raw);
  return name;
}

function syncUrlRoomCode(code) {
  const url = new URL(window.location.href);
  if (code) {
    url.searchParams.set('room', code);
  } else {
    url.searchParams.delete('room');
  }
  window.history.replaceState({}, '', url.toString());
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(tr('copiedToast', { label }), 'success');
  } catch {
    showToast(tr('copyFailToast', { text }), 'info');
  }
}

// ==================== WEBSOCKET CLIENT ====================
function updateConnectionLabel() {
  const map = {
    connecting: 'connConnecting',
    connected: 'connLive',
    disconnected: 'connReconnecting',
  };
  els.connIndicator.dataset.status = appState.connStatus;
  els.connLabel.textContent = tr(map[appState.connStatus] || 'connConnecting');
}

function setConnectionStatus(status) {
  appState.connStatus = status;
  updateConnectionLabel();
}

function send(payload) {
  if (!appState.ws || appState.ws.readyState !== WebSocket.OPEN) {
    showToast(tr('notConnectedToast'), 'error');
    return false;
  }
  appState.ws.send(JSON.stringify(payload));
  return true;
}

function connect() {
  if (appState.ws && (appState.ws.readyState === WebSocket.OPEN || appState.ws.readyState === WebSocket.CONNECTING)) {
    return;
  }
  setConnectionStatus('connecting');

  const ws = new WebSocket(getWsUrl());
  appState.ws = ws;

  ws.addEventListener('open', () => {
    appState.connected = true;
    appState.reconnectAttempt = 0;
    setConnectionStatus('connected');

    if (appState.activeRoomCode && appState.sessionId) {
      send({
        type: 'join_room',
        roomCode: appState.activeRoomCode,
        sessionId: appState.sessionId,
        name: localStorage.getItem(STORAGE_NAME_KEY) || 'Player',
      });
    } else {
      send({ type: 'list_rooms' });
    }
  });

  ws.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    handleServerMessage(msg);
  });

  ws.addEventListener('close', (event) => {
    appState.connected = false;
    appState.ws = null;
    if (event.code === CLOSE_SESSION_TAKEN_OVER) {
      // Give up the session, or both tabs would keep kicking each other out.
      appState.sessionId = null;
      sessionStorage.removeItem(SESSION_ID_KEY);
      handleServerMessage({ type: 'left_room' });
      showToast(tr('sessionTakenOverToast'), 'info');
    }
    setConnectionStatus('disconnected');
    if (appState.shouldAutoReconnect) {
      const delay = Math.min(8000, 600 * Math.pow(1.6, appState.reconnectAttempt));
      appState.reconnectAttempt += 1;
      clearTimeout(appState.reconnectTimer);
      appState.reconnectTimer = setTimeout(connect, delay);
    }
  });

  ws.addEventListener('error', () => {
    // Close event handles retry.
  });
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case 'room_list':
      appState.openRooms = msg.rooms || [];
      renderOpenRooms();
      break;

    case 'joined':
      appState.sessionId = msg.sessionId;
      appState.activeRoomCode = msg.roomCode;
      sessionStorage.setItem(SESSION_ID_KEY, msg.sessionId);
      sessionStorage.setItem(SESSION_ROOM_KEY, msg.roomCode);
      syncUrlRoomCode(msg.roomCode);
      if (msg.reconnected) {
        showToast(tr('reconnectedToast', { code: msg.roomCode }), 'success');
      }
      break;

    case 'left_room':
      appState.activeRoomCode = null;
      appState.roomState = null;
      appState.lastEventId = null;
      appState.lastTurnPlayerId = null;
      appState.lastRoundStatus = null;
      sessionStorage.removeItem(SESSION_ROOM_KEY);
      syncUrlRoomCode(null);
      closeDrawer();
      if (els.dialogResults.open) els.dialogResults.close();
      if (els.dialogColor.open) els.dialogColor.close();
      if (msg.reason) showToast(localizeServerMessage(appState.lang, msg.reason), 'error');
      els.chatMessages.textContent = '';
      render();
      break;

    case 'state':
      if (msg.state?.serverTime) {
        appState.clockOffsetMs = msg.state.serverTime - Date.now();
      }
      onNewRoomState(msg.state);
      break;

    case 'chat':
      appendChatMessage(msg);
      break;

    case 'error': {
      const rawMsg = msg.message || '';
      showToast(rawMsg ? localizeServerMessage(appState.lang, rawMsg) : tr('actionFailedToast'), 'error');
      if (
        appState.activeRoomCode &&
        !appState.roomState &&
        String(rawMsg).includes('not found')
      ) {
        appState.activeRoomCode = null;
        sessionStorage.removeItem(SESSION_ROOM_KEY);
        syncUrlRoomCode(null);
        render();
      }
      break;
    }
  }
}

function onNewRoomState(state) {
  const prevEventId = appState.lastEventId;
  const prevTurnId = appState.lastTurnPlayerId;
  const prevStatus = appState.lastRoundStatus;

  appState.roomState = state;
  appState.lastRoundStatus = state.status;

  if (state.lastEvent && state.lastEvent.id !== prevEventId) {
    appState.lastEventId = state.lastEvent.id;
    if (prevEventId !== null) {
      triggerEventFeedback(state.lastEvent);
    }
  }

  const nextTurnId = state.game?.currentPlayerId || null;
  if (
    state.status === 'playing' &&
    nextTurnId === state.you?.id &&
    prevTurnId !== nextTurnId
  ) {
    sfx.yourTurn();
  }
  appState.lastTurnPlayerId = nextTurnId;

  if (state.status !== 'finished' && els.dialogResults.open) {
    els.dialogResults.close();
  }
  if (state.status !== 'playing' && els.dialogColor.open) {
    els.dialogColor.close();
  }
  if (state.status === 'finished' && prevStatus !== 'finished') {
    sfx.win();
  }

  render();
}

let calloutTimer = null;
function triggerEventFeedback(ev) {
  if (!ev || !ev.label) return;

  if (ev.type === 'play') sfx.playCard();
  else if (ev.type === 'draw' || ev.type === 'penalty') sfx.draw();
  else if (ev.type === 'skip' || ev.type === 'reverse' || ev.type === 'draw2' || ev.type === 'wild' || ev.type === 'wild4') {
    sfx.special();
  } else if (ev.type === 'uno' || ev.type === 'caught') {
    sfx.uno();
  }

  els.eventCallout.textContent = localizeEventLabel(appState.lang, ev);
  els.eventCallout.hidden = false;
  els.eventCallout.style.animation = 'none';
  void els.eventCallout.offsetWidth;
  els.eventCallout.style.animation = '';

  clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => {
    els.eventCallout.hidden = true;
  }, 1900);
}

// ==================== RENDERING ====================
function render() {
  const s = appState.roomState;
  document.body.classList.toggle('in-room', Boolean(s));

  if (!s) {
    els.viewHome.hidden = false;
    els.viewLobby.hidden = true;
    els.viewGame.hidden = true;
    els.topbarRoomBadge.hidden = true;
    els.btnLeaveRoom.hidden = true;
    els.btnChatToggle.hidden = true;
    els.tableBg.style.setProperty('--active-glow', 'rgba(30, 168, 93, 0.16)');
    renderOpenRooms();
    return;
  }

  els.topbarRoomBadge.hidden = false;
  els.topbarCodeText.textContent = s.roomCode;
  els.btnLeaveRoom.hidden = false;
  els.btnChatToggle.hidden = false;

  if (s.status === 'lobby') {
    els.viewHome.hidden = true;
    els.viewLobby.hidden = false;
    els.viewGame.hidden = true;
    els.tableBg.style.setProperty('--active-glow', 'rgba(244, 190, 23, 0.14)');
    renderLobby(s);
    renderLogs(s.logs || []);
  } else {
    els.viewHome.hidden = true;
    els.viewLobby.hidden = true;
    els.viewGame.hidden = false;
    renderGame(s);
    renderLogs(s.logs || []);
    if (s.status === 'finished') {
      renderResults(s);
    }
  }
}

function renderOpenRooms() {
  const list = els.openRoomsList;
  list.textContent = '';

  if (appState.openRooms.length === 0) {
    list.appendChild(el('div', 'empty-state', tr('noOpenRooms')));
    return;
  }

  for (const room of appState.openRooms) {
    const row = el('div', 'room-row');
    const info = el('div', 'room-row-info');
    info.appendChild(el('span', 'room-row-code', room.code));
    info.appendChild(el('span', 'room-row-meta', `${room.hostName} · ${room.playerCount}/${room.maxPlayers}`));

    const chip = el('span', `status-chip ${room.status === 'playing' ? 'playing' : ''}`,
      room.status === 'playing' ? tr('statusInGame') : tr('statusOpen')
    );
    info.appendChild(chip);
    row.appendChild(info);

    const joinBtn = el('button', 'btn btn-secondary btn-sm', tr('join'));
    joinBtn.type = 'button';
    joinBtn.disabled = room.status === 'playing' || room.playerCount >= room.maxPlayers;
    joinBtn.addEventListener('click', () => {
      send({
        type: 'join_room',
        roomCode: room.code,
        name: getNickname(),
        sessionId: appState.sessionId,
      });
    });
    row.appendChild(joinBtn);
    list.appendChild(row);
  }
}

function renderLobby(s) {
  const isHost = Boolean(s.you?.isHost);
  els.lobbyCode.textContent = s.roomCode;
  els.lobbyCount.textContent = tr('playersCount', { count: s.players.length, max: 10 });
  els.btnAddBot.hidden = !isHost;
  els.btnAddBot.disabled = s.players.length >= 10;

  els.lobbyPlayersList.textContent = '';
  for (const p of s.players) {
    const li = el('li', `player-row ${p.connected ? '' : 'is-offline'}`);
    const avatar = el('div', 'avatar-chip', p.name.slice(0, 1).toUpperCase());
    avatar.style.background = p.avatarColor;
    li.appendChild(avatar);

    const main = el('div', 'player-row-main');
    main.appendChild(el('div', 'player-row-name', p.name));
    const subParts = [];
    if (p.wins > 0) subParts.push(tPlural(appState.lang, 'wins', p.wins));
    if (p.score > 0) subParts.push(tr('pointsShort', { count: p.score }));
    if (!p.connected) subParts.push(tr('reconnecting'));
    main.appendChild(el('div', 'player-row-sub', subParts.join(' · ') || tr('ready')));
    li.appendChild(main);

    if (p.isHost) li.appendChild(el('span', 'badge badge-host', tr('badgeHost')));
    if (p.id === s.you?.id) li.appendChild(el('span', 'badge badge-you', tr('badgeYou')));
    if (p.isBot) li.appendChild(el('span', 'badge badge-bot', tr('badgeBot')));

    if (isHost && p.id !== s.you?.id) {
      const kick = el('button', 'kick-btn', tr('remove'));
      kick.type = 'button';
      kick.addEventListener('click', () => {
        send({ type: 'kick_player', targetId: p.id });
      });
      li.appendChild(kick);
    }

    els.lobbyPlayersList.appendChild(li);
  }

  // Settings
  els.settingStacking.checked = s.settings.stacking;
  els.settingDrawUntil.checked = s.settings.drawUntilPlayable;
  els.settingPublic.checked = s.settings.isPublic;
  els.settingTimer.value = String(s.settings.turnTimerSeconds);

  els.settingStacking.disabled = !isHost;
  els.settingDrawUntil.disabled = !isHost;
  els.settingPublic.disabled = !isHost;
  els.settingTimer.disabled = !isHost;
  els.settingsHint.textContent = isHost ? tr('settingsSyncLive') : tr('settingsHostOnly');

  const canStart = isHost && s.players.length >= 2;
  els.btnStartGame.disabled = !canStart;
  els.btnStartGame.hidden = !isHost;

  if (s.players.length < 2) {
    els.lobbyStatusMsg.textContent = isHost ? tr('lobbyNeedMoreHost') : tr('lobbyNeedMoreGuest');
  } else if (isHost) {
    els.lobbyStatusMsg.textContent = tPlural(appState.lang, 'lobbyReadyHost', s.players.length);
  } else {
    els.lobbyStatusMsg.textContent = tr('lobbyWaitingHostStart');
  }
}

function renderGame(s) {
  const g = s.game;
  if (!g) return;

  const activeColor = g.currentColor || 'red';
  els.tableBg.style.setProperty('--active-glow', COLOR_GLOW[activeColor] || COLOR_GLOW.red);
  els.arenaWrap.dataset.color = activeColor;
  els.arenaWrap.dataset.direction = String(g.direction || 1);

  els.activeColorPill.dataset.color = activeColor;
  els.activeColorShape.textContent = COLOR_SHAPES[activeColor] || '';
  els.activeColorLabel.textContent = tr(`color_${activeColor}`).toUpperCase();

  // Pending stack badge
  if (g.pendingDraw > 0) {
    els.pendingBadge.hidden = false;
    els.pendingBadge.textContent = `+${g.pendingDraw}`;
  } else {
    els.pendingBadge.hidden = true;
  }

  // Opponents
  const myIdx = s.players.findIndex((p) => p.id === s.you?.id);
  const opponents = [];
  for (let i = 1; i < s.players.length; i++) {
    opponents.push(s.players[(myIdx + i) % s.players.length]);
  }

  els.opponentsZone.textContent = '';
  for (const p of opponents) {
    const isActive = g.currentPlayerId === p.id && s.status === 'playing';
    const seat = el('div', `opponent-seat ${isActive ? 'is-active' : ''} ${p.connected ? '' : 'is-offline'}`);

    const avatar = el('div', 'avatar-chip', p.name.slice(0, 1).toUpperCase());
    avatar.style.background = p.avatarColor;
    seat.appendChild(avatar);

    const info = el('div', 'opponent-info');
    info.appendChild(el('div', 'opponent-name', p.name));

    const meta = el('div', 'opponent-meta');
    const mini = el('div', 'mini-hand');
    const showBacks = Math.min(p.handCount, 5);
    for (let i = 0; i < showBacks; i++) {
      mini.appendChild(el('span', 'mini-card-back'));
    }
    meta.appendChild(mini);
    meta.appendChild(el('span', 'card-count-badge', `${p.handCount}`));
    info.appendChild(meta);
    seat.appendChild(info);

    if (p.handCount === 1 && p.calledUno) {
      seat.appendChild(el('span', 'uno-called-tag', 'UNO!'));
    }

    if (p.unoVulnerable && s.status === 'playing') {
      const catchBtn = el('button', 'catch-btn', tr('catchBtn'));
      catchBtn.type = 'button';
      catchBtn.addEventListener('click', () => {
        send({ type: 'catch_uno', targetId: p.id });
      });
      seat.appendChild(catchBtn);
    }

    if (isActive && g.turnEndsAt && s.settings.turnTimerSeconds > 0) {
      const bar = el('div', 'opp-timer-bar');
      const fill = el('div', 'opp-timer-fill');
      fill.dataset.endsAt = String(g.turnEndsAt);
      fill.dataset.totalMs = String(s.settings.turnTimerSeconds * 1000);
      bar.appendChild(fill);
      seat.appendChild(bar);
    }

    els.opponentsZone.appendChild(seat);
  }

  // Draw pile
  const isMyTurn = g.currentPlayerId === s.you?.id && s.status === 'playing';
  const canDraw = isMyTurn && !s.you?.canPass;
  els.drawCount.textContent = String(g.drawCount);
  els.btnDrawPile.disabled = !canDraw;
  const mustDraw = Boolean(s.you?.mustDrawOrStack && (s.you?.playableCardIds?.length || 0) === 0);
  const noMoves = isMyTurn && !s.you?.canPass && (s.you?.playableCardIds?.length || 0) === 0;
  els.btnDrawPile.classList.toggle('should-draw', mustDraw || noMoves);
  if (isMyTurn && g.pendingDraw > 0) {
    els.drawHint.hidden = false;
    els.drawHint.textContent = tr('drawPenaltyHint', { n: g.pendingDraw });
  } else if (noMoves) {
    els.drawHint.hidden = false;
    els.drawHint.textContent = tr('drawKeyHint');
  } else {
    els.drawHint.hidden = true;
  }

  // Discard pile
  els.discardPile.textContent = '';
  const stack = g.recentDiscards || (g.topCard ? [g.topCard] : []);
  stack.forEach((card, idx) => {
    const node = createCardElement(card);
    const deg = idx === stack.length - 1 ? cardRotation(card.id) * 0.45 : cardRotation(card.id);
    node.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    node.style.zIndex = String(idx + 1);
    els.discardPile.appendChild(node);
  });

  // Turn banner
  els.turnBanner.classList.toggle('is-my-turn', isMyTurn);
  if (isMyTurn) {
    if (g.pendingDraw > 0) {
      els.turnText.textContent = s.you.playableCardIds.length > 0
        ? tr('turnStackOrDraw', { n: g.pendingDraw })
        : tPlural(appState.lang, 'turnMustDrawPenalty', g.pendingDraw, { n: g.pendingDraw });
    } else if (s.you.canPass) {
      els.turnText.textContent = tr('turnPlayOrKeep');
    } else {
      els.turnText.textContent = tr('turnYourTurn');
    }
  } else {
    const activePlayer = s.players.find((p) => p.id === g.currentPlayerId);
    els.turnText.textContent = activePlayer ? tr('turnOther', { name: activePlayer.name }) : tr('waiting');
  }

  // Results, Pass & UNO buttons
  els.btnShowResults.hidden = s.status !== 'finished';
  els.btnPass.hidden = !s.you?.canPass;
  els.btnUno.disabled = !s.you?.canCallUno;

  // Hand tray
  const hand = s.you?.hand || [];
  const playableSet = new Set(s.you?.playableCardIds || []);
  const drawnId = s.you?.drawnPlayableCardId || null;

  els.handTray.textContent = '';
  const colorOrder = { red: 0, yellow: 1, green: 2, blue: 3, wild: 4 };
  const sortedHand = hand.slice().sort((a, b) => {
    const ca = colorOrder[a.color] ?? 5;
    const cb = colorOrder[b.color] ?? 5;
    if (ca !== cb) return ca - cb;
    return a.value.localeCompare(b.value, undefined, { numeric: true });
  });

  sortedHand.forEach((card, idx) => {
    const isPlayable = playableSet.has(card.id);
    const btn = el('button', 'hand-card-btn');
    btn.type = 'button';
    btn.classList.add(isPlayable ? 'is-playable' : 'is-unplayable');
    if (drawnId === card.id) btn.classList.add('is-drawn-highlight');

    const label = getCardDisplay(card);
    const colorName = tr(`color_${card.color}`);
    btn.setAttribute('aria-label', `${colorName} ${label.label}${isPlayable ? tr('playableSuffix') : ''}`);
    btn.disabled = !isPlayable;

    if (sortedHand.length >= 3 && sortedHand.length <= 12) {
      const mid = (sortedHand.length - 1) / 2;
      const offset = idx - mid;
      const angle = offset * 1.4;
      const drop = Math.abs(offset) * 1.8;
      btn.style.transform = `translateY(${drop.toFixed(1)}px) rotate(${angle.toFixed(1)}deg)`;
      btn.addEventListener('pointerenter', (e) => {
        if (isPlayable && e.pointerType === 'mouse') btn.style.transform = '';
      });
      btn.addEventListener('pointerleave', (e) => {
        if (isPlayable && e.pointerType === 'mouse') {
          btn.style.transform = `translateY(${drop.toFixed(1)}px) rotate(${angle.toFixed(1)}deg)`;
        }
      });
    }

    btn.appendChild(createCardElement(card));
    btn.addEventListener('click', () => onCardClick(card));
    els.handTray.appendChild(btn);
  });

  updateTurnTimers();
}

function renderResults(s) {
  const res = s.roundResult;
  if (!res) return;

  const isMe = res.winnerId === s.you?.id;
  els.resultsTitle.textContent = isMe ? tr('resultsYouWon') : tr('resultsOtherWon', { name: res.winnerName });
  els.resultsSub.textContent = tr('resultsSub', { round: res.roundNumber, points: res.pointsEarned });

  els.resultsTbody.textContent = '';
  const merged = res.breakdown
    .map((row) => {
      const p = s.players.find((pl) => pl.id === row.id);
      return { ...row, total: p?.score ?? row.roundPoints };
    })
    .sort((a, b) => b.total - a.total);

  for (const row of merged) {
    const trEl = el('tr');
    const nameTd = el('td', '', row.id === res.winnerId ? `★ ${row.name}` : row.name);
    trEl.appendChild(nameTd);
    trEl.appendChild(el('td', '', String(row.cardsLeft)));
    trEl.appendChild(el('td', '', row.id === res.winnerId ? `+${res.pointsEarned}` : '0'));
    trEl.appendChild(el('td', '', String(row.total)));
    els.resultsTbody.appendChild(trEl);
  }

  const isHost = Boolean(s.you?.isHost);
  els.btnNextRound.hidden = !isHost;
  els.btnBackLobby.hidden = !isHost;
  els.resultsWaitNote.hidden = isHost;

  if (!els.dialogResults.open) {
    els.dialogResults.showModal();
  }
}

function renderLogs(logs) {
  els.logList.textContent = '';
  for (let i = logs.length - 1; i >= 0; i--) {
    const entry = logs[i];
    const li = el('li', `kind-${entry.kind}`, localizeLogText(appState.lang, entry.text));
    els.logList.appendChild(li);
  }
}

function appendChatMessage(msg) {
  const row = el('div', 'chat-msg');
  const sender = el('span', 'chat-msg-sender', msg.senderName);
  sender.style.color = msg.avatarColor || '#fde047';
  row.appendChild(sender);
  row.appendChild(document.createTextNode(msg.text));
  els.chatMessages.appendChild(row);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;

  if (!appState.drawerOpen || appState.activeDrawerTab !== 'chat') {
    appState.hasUnreadChat = true;
    els.chatUnreadDot.hidden = false;
  }
}

// ==================== TIMERS ====================
function updateTurnTimers() {
  const s = appState.roomState;
  const endsAt = s?.game?.turnEndsAt;
  const now = Date.now() + appState.clockOffsetMs;

  if (s?.status === 'playing' && endsAt) {
    const remainingSec = Math.max(0, Math.ceil((endsAt - now) / 1000));
    els.turnTimerPill.hidden = false;
    els.turnTimerPill.textContent = tr('timerSeconds', { n: remainingSec });
    els.turnTimerPill.classList.toggle('is-low', remainingSec <= 5);
  } else {
    els.turnTimerPill.hidden = true;
  }

  document.querySelectorAll('.opp-timer-fill').forEach((fill) => {
    const end = Number(fill.dataset.endsAt);
    const total = Number(fill.dataset.totalMs) || 30000;
    const pct = Math.max(0, Math.min(100, ((end - now) / total) * 100));
    fill.style.width = `${pct.toFixed(1)}%`;
  });
}

setInterval(updateTurnTimers, 250);

// ==================== ACTIONS & EVENTS ====================
function onCardClick(card) {
  ensureAudio();
  if (card.color === 'wild') {
    appState.pendingWildCardId = card.id;
    els.dialogColor.showModal();
    return;
  }
  send({ type: 'play_card', cardId: card.id });
}

function chooseWildColor(color) {
  if (!appState.pendingWildCardId) return;
  const cardId = appState.pendingWildCardId;
  appState.pendingWildCardId = null;
  if (els.dialogColor.open) els.dialogColor.close();
  send({ type: 'play_card', cardId, chosenColor: color });
}

function openDrawer(tab = appState.activeDrawerTab) {
  appState.drawerOpen = true;
  appState.activeDrawerTab = tab;
  els.sideDrawer.hidden = false;
  switchDrawerTab(tab);
}

function closeDrawer() {
  appState.drawerOpen = false;
  els.sideDrawer.hidden = true;
}

function switchDrawerTab(tab) {
  appState.activeDrawerTab = tab;
  const isChat = tab === 'chat';
  els.tabChat.classList.toggle('is-active', isChat);
  els.tabChat.setAttribute('aria-selected', String(isChat));
  els.tabLog.classList.toggle('is-active', !isChat);
  els.tabLog.setAttribute('aria-selected', String(!isChat));
  els.drawerChatPanel.hidden = !isChat;
  els.drawerLogPanel.hidden = isChat;
  if (isChat) {
    appState.hasUnreadChat = false;
    els.chatUnreadDot.hidden = true;
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }
}

// Language switch
document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setLanguage(btn.dataset.lang);
  });
});

// Home forms
els.formCreateRoom.addEventListener('submit', (e) => {
  e.preventDefault();
  ensureAudio();
  send({
    type: 'create_room',
    name: getNickname(),
    sessionId: appState.sessionId,
    settings: { isPublic: els.createPublic.checked },
  });
});

els.formJoinRoom.addEventListener('submit', (e) => {
  e.preventDefault();
  ensureAudio();
  const code = els.joinCodeInput.value.trim().toUpperCase();
  if (code.length !== 5) {
    showToast(tr('invalidRoomCodeToast'), 'error');
    els.joinCodeInput.focus();
    return;
  }
  send({
    type: 'join_room',
    roomCode: code,
    name: getNickname(),
    sessionId: appState.sessionId,
  });
});

els.joinCodeInput.addEventListener('input', () => {
  els.joinCodeInput.value = els.joinCodeInput.value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
});

els.btnRefreshRooms.addEventListener('click', () => {
  send({ type: 'list_rooms' });
});

// Lobby buttons
els.btnCopyCode.addEventListener('click', () => {
  if (appState.roomState) copyText(appState.roomState.roomCode, tr('labelRoomCode'));
});

els.topbarCopyCode.addEventListener('click', () => {
  if (appState.roomState) copyText(appState.roomState.roomCode, tr('labelRoomCode'));
});

els.btnCopyLink.addEventListener('click', () => {
  if (!appState.roomState) return;
  const url = `${window.location.origin}/?room=${appState.roomState.roomCode}`;
  copyText(url, tr('labelInviteLink'));
});

els.btnAddBot.addEventListener('click', () => {
  send({ type: 'add_bot' });
});

els.btnStartGame.addEventListener('click', () => {
  ensureAudio();
  send({ type: 'start_game' });
});

els.btnLeaveRoom.addEventListener('click', () => {
  send({ type: 'leave_room' });
});

function emitSettingsPatch() {
  send({
    type: 'update_settings',
    settings: {
      stacking: els.settingStacking.checked,
      drawUntilPlayable: els.settingDrawUntil.checked,
      isPublic: els.settingPublic.checked,
      turnTimerSeconds: Number(els.settingTimer.value),
    },
  });
}

[els.settingStacking, els.settingDrawUntil, els.settingPublic, els.settingTimer].forEach((input) => {
  input.addEventListener('change', emitSettingsPatch);
});

// Game table buttons
els.btnDrawPile.addEventListener('click', () => {
  ensureAudio();
  send({ type: 'draw_card' });
});

els.btnPass.addEventListener('click', () => {
  ensureAudio();
  send({ type: 'pass_turn' });
});

els.btnUno.addEventListener('click', () => {
  ensureAudio();
  send({ type: 'call_uno' });
});

// Color dialog
document.querySelectorAll('.color-choice').forEach((btn) => {
  btn.addEventListener('click', () => chooseWildColor(btn.dataset.color));
});

els.btnColorCancel.addEventListener('click', () => {
  appState.pendingWildCardId = null;
  els.dialogColor.close();
});

els.dialogColor.addEventListener('cancel', () => {
  appState.pendingWildCardId = null;
});

// Results dialog
els.btnShowResults.addEventListener('click', () => {
  if (appState.roomState?.status === 'finished') renderResults(appState.roomState);
});

els.btnNextRound.addEventListener('click', () => {
  ensureAudio();
  send({ type: 'start_game' });
});

els.btnBackLobby.addEventListener('click', () => {
  send({ type: 'return_to_lobby' });
});

// Sound toggle & Rules
els.btnSound.setAttribute('aria-pressed', String(appState.soundEnabled));
els.btnSound.addEventListener('click', () => {
  appState.soundEnabled = !appState.soundEnabled;
  localStorage.setItem(STORAGE_SOUND_KEY, String(appState.soundEnabled));
  els.btnSound.setAttribute('aria-pressed', String(appState.soundEnabled));
  if (appState.soundEnabled) sfx.playCard();
});

els.btnRules.addEventListener('click', () => els.dialogRules.showModal());
els.btnRulesClose.addEventListener('click', () => els.dialogRules.close());
els.dialogRules.addEventListener('click', (e) => {
  if (e.target === els.dialogRules) els.dialogRules.close();
});

// Chat drawer
els.btnChatToggle.addEventListener('click', () => {
  if (appState.drawerOpen) closeDrawer();
  else openDrawer(appState.activeDrawerTab);
});

els.btnDrawerClose.addEventListener('click', closeDrawer);
els.tabChat.addEventListener('click', () => switchDrawerTab('chat'));
els.tabLog.addEventListener('click', () => switchDrawerTab('log'));

els.chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = els.chatInput.value.trim();
  if (!text) return;
  if (send({ type: 'chat', text })) {
    els.chatInput.value = '';
  }
});

document.querySelectorAll('.react-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    send({ type: 'chat', text: btn.dataset.react });
  });
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (els.dialogColor.open) {
    const keyMap = { '1': 'red', r: 'red', '2': 'yellow', y: 'yellow', '3': 'green', g: 'green', '4': 'blue', b: 'blue' };
    const chosen = keyMap[e.key.toLowerCase()];
    if (chosen) {
      e.preventDefault();
      chooseWildColor(chosen);
    }
    return;
  }

  const s = appState.roomState;
  if (!s || s.status !== 'playing') return;

  const key = e.key.toLowerCase();
  if (key === 'u' && s.you?.canCallUno) {
    e.preventDefault();
    send({ type: 'call_uno' });
  } else if (key === 'd') {
    if (s.you?.canPass) {
      e.preventDefault();
      send({ type: 'pass_turn' });
    } else if (!els.btnDrawPile.disabled) {
      e.preventDefault();
      send({ type: 'draw_card' });
    }
  }
});

// ==================== BOOT ====================
const savedName = localStorage.getItem(STORAGE_NAME_KEY);
if (savedName) els.playerNameInput.value = savedName;

const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom && !appState.activeRoomCode) {
  els.joinCodeInput.value = urlRoom.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

applyStaticTranslations();
render();
connect();
