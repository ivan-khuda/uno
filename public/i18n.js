export const STORAGE_LANG_KEY = 'uno_lang';
export const DEFAULT_LANG = 'en';
export const SUPPORTED_LANGS = ['en', 'uk'];

const pluralRules = {
  en: new Intl.PluralRules('en'),
  uk: new Intl.PluralRules('uk'),
};

export const TRANSLATIONS = {
  en: {
    pageTitle: 'UNO Tabletop — Multiplayer Rooms',
    brandSub: 'Tabletop Rooms',
    room: 'Room',
    copyRoomCodeTitle: 'Copy room code',
    connConnecting: 'Connecting',
    connLive: 'Live',
    connReconnecting: 'Reconnecting',
    soundToggleAria: 'Toggle sound effects',
    soundToggleTitle: 'Sound effects',
    rulesAria: 'Rules',
    rulesTitle: 'Rules',
    chatToggleAria: 'Toggle chat and game log',
    chatToggleTitle: 'Chat & Log',
    leave: 'Leave',
    langSwitchAria: 'Switch language',

    // Home
    homeRegionAria: 'Lobby',
    heroTitleLine1: 'Play UNO with friends,',
    heroTitleLine2: 'anywhere in real time.',
    heroSub: 'Create a private or public room, share the 5-letter link, and play live over WebSockets. Add bots anytime to test or fill seats.',
    nicknameLabel: 'Your nickname',
    nicknamePlaceholder: 'e.g. Alex',
    hostRoomTitle: 'Host a new room',
    hostRoomDesc: 'You control stacking, draw rules, turn timer, and bots.',
    listOpenRooms: 'List in open rooms',
    createRoomBtn: 'Create Room',
    joinCodeTitle: 'Join with a code',
    joinCodeDesc: 'Enter the 5-character room code shared by your friend.',
    roomCodeAria: 'Room code',
    joinRoomBtn: 'Join Room',
    openRoomsTitle: 'Open rooms',
    refresh: 'Refresh',
    noOpenRooms: 'No public rooms open yet — host one above!',
    statusOpen: 'Open',
    statusInGame: 'In Game',
    join: 'Join',

    // Waiting room
    waitingRegionAria: 'Waiting room',
    roomCodeEyebrow: 'Room Code',
    copyInviteLink: 'Copy Invite Link',
    copyCode: 'Copy Code',
    playersCount: '{count} / {max} players',
    playersHeading: 'Players',
    addBot: '+ Add Bot',
    ready: 'Ready',
    reconnecting: 'Reconnecting…',
    winsOne: '{count} win',
    winsOther: '{count} wins',
    pointsShort: '{count} pts',
    badgeHost: 'Host',
    badgeYou: 'You',
    badgeBot: 'Bot',
    remove: 'Remove',
    houseRulesHeading: 'House Rules',
    settingsSyncLive: 'Changes sync live',
    settingsHostOnly: 'Only host can edit',
    settingStackTitle: 'Stack +2 & +4',
    settingStackDesc: 'Chain draw cards onto the next player',
    settingDrawUntilTitle: 'Draw until playable',
    settingDrawUntilDesc: 'Keep drawing until a card matches',
    settingPublicTitle: 'Public room',
    settingPublicDesc: 'Show this room in the lobby browser',
    settingTimerTitle: 'Turn timer',
    settingTimerDesc: 'Auto-draw when time expires',
    timerOff: 'Off',
    timerSeconds: '{n}s',
    lobbyNeedMoreHost: 'Invite a friend or click “+ Add Bot” to start.',
    lobbyNeedMoreGuest: 'Waiting for more players to join…',
    lobbyReadyHost: 'Ready to play with {count} players!',
    lobbyWaitingHostStart: 'Waiting for the host to start the game…',
    startGame: 'Start Game',

    // Game table
    gameRegionAria: 'UNO game table',
    otherPlayersAria: 'Other players',
    drawCardAria: 'Draw card',
    discardPileAria: 'Discard pile',
    yourCardsAria: 'Your cards',
    drawLabel: 'Draw',
    drawPenaltyHint: 'Draw +{n}',
    drawKeyHint: 'Draw (D)',
    waiting: 'Waiting…',
    turnYourTurn: 'Your turn!',
    turnOther: "{name}'s turn",
    turnStackOrDraw: 'Stack +2/+4 or draw {n}!',
    turnMustDrawPenalty: 'Draw {n} penalty cards',
    turnPlayOrKeep: 'Play drawn card or keep it',
    keepAndPass: 'Keep & Pass',
    catchBtn: 'CATCH! +2',
    playableSuffix: ' (playable)',

    // Colors & cards
    color_red: 'Red',
    color_yellow: 'Yellow',
    color_green: 'Green',
    color_blue: 'Blue',
    color_wild: 'Wild',
    card_skip: 'Skip',
    card_reverse: 'Reverse',
    card_draw2: 'Draw Two',
    card_wild: 'Wild',
    card_wild4: 'Wild Draw Four',

    // Drawer
    drawerAria: 'Chat and game log',
    tabChat: 'Chat',
    tabLog: 'Game Log',
    closeDrawerAria: 'Close drawer',
    quickReactionsAria: 'Quick reactions',
    reactHurry: 'Hurry!',
    reactHurryText: 'Hurry! ⏳',
    chatPlaceholder: 'Send a message…',
    send: 'Send',

    // Wild Color Dialog
    colorDialogTitle: 'Choose a color',
    colorDialogSub: 'Pick the next active color (keys 1–4 or R/Y/G/B)',
    cancel: 'Cancel',

    // Results Dialog
    resultsYouWon: 'You won! 🎉',
    resultsOtherWon: '{name} wins!',
    resultsSub: 'Round {round} · +{points} points earned',
    colPlayer: 'Player',
    colCards: 'Cards',
    colPts: '+Pts',
    colTotal: 'Total',
    showResults: 'Show results',
    playAgain: 'Play Again',
    backToLobby: 'Back to Lobby',
    waitingHostNextRound: 'Waiting for host to start the next round…',

    // Rules Dialog
    rulesTitleHeading: 'Quick Rules',
    closeRulesAria: 'Close rules',
    rulesMatchLabel: 'Match:',
    rulesMatchBody1: "Play a card matching the top card's ",
    rulesMatchColor: 'color',
    rulesMatchNumber: 'number/symbol',
    rulesMatchOrPlay: ', or play a ',
    rulesMatchWild: 'Wild',
    rulesActionsLabel: 'Action cards:',
    rulesActionsSkip: 'Skip (⊘)',
    rulesActionsSkipBody: ' skips the next player. ',
    rulesActionsReverse: 'Reverse (⇄)',
    rulesActionsReverseBody: ' flips turn order (acts as Skip with 2 players). ',
    rulesActionsDraw: ' and ',
    rulesActionsDrawBody: ' force draws.',
    rulesStackLabel: 'Stacking (optional):',
    rulesStackBody1: 'When enabled, stack ',
    rulesStackBody2: ' onto ',
    rulesStackBody3: ', or ',
    rulesStackBody4: ' onto ',
    rulesUnoLabel: 'Call UNO!:',
    rulesUnoBody1: 'Press ',
    rulesUnoBody2: ' (or key ',
    rulesUnoBody3: ') when you have 1 card (or 2 on your turn). If someone forgets, click ',
    rulesUnoBody4: ' on them for +2 penalty cards!',
    rulesColorblindLabel: 'Color-blind friendly:',
    rulesColorblindBody: 'Each color also has a unique shape — Red ●, Yellow ▲, Green ◆, Blue ■.',
    rulesShortcutsLabel: 'Shortcuts:',
    rulesShortcutsDraw: ' draw/pass · ',
    rulesShortcutsUno: ' call UNO · ',
    rulesShortcutsColor: ' pick wild color.',

    // Toasts
    copiedToast: '{label} copied!',
    copyFailToast: 'Could not copy — value: {text}',
    labelRoomCode: 'Room code',
    labelInviteLink: 'Invite link',
    notConnectedToast: 'Not connected to server — reconnecting…',
    reconnectedToast: 'Reconnected to room {code}!',
    sessionTakenOverToast: 'This game was opened in another tab.',
    invalidRoomCodeToast: 'Enter a valid 5-character room code.',
    actionFailedToast: 'Action failed.',
  },

  uk: {
    pageTitle: 'UNO за столом — Багатокористувацькі кімнати',
    brandSub: 'Ігрові кімнати',
    room: 'Кімната',
    copyRoomCodeTitle: 'Скопіювати код кімнати',
    connConnecting: 'Підключення',
    connLive: 'Онлайн',
    connReconnecting: 'Перепідключення',
    soundToggleAria: 'Увімкнути або вимкнути звуки',
    soundToggleTitle: 'Звукові ефекти',
    rulesAria: 'Правила',
    rulesTitle: 'Правила',
    chatToggleAria: 'Відкрити чат і журнал гри',
    chatToggleTitle: 'Чат і журнал',
    leave: 'Вийти',
    langSwitchAria: 'Змінити мову',

    // Home
    homeRegionAria: 'Лобі',
    heroTitleLine1: 'Грайте в UNO з друзями,',
    heroTitleLine2: 'будь-де у реальному часі.',
    heroSub: 'Створіть приватну або відкриту кімнату, поділіться 5-літерним посиланням і грайте наживо через WebSockets. Додавайте ботів будь-коли, щоб протестувати або заповнити місця.',
    nicknameLabel: 'Ваш нікнейм',
    nicknamePlaceholder: 'напр. Олексій',
    hostRoomTitle: 'Створити нову кімнату',
    hostRoomDesc: 'Ви керуєте стеком карт, правилами добору, таймером ходу та ботами.',
    listOpenRooms: 'Показувати у списку відкритих кімнат',
    createRoomBtn: 'Створити кімнату',
    joinCodeTitle: 'Приєднатися за кодом',
    joinCodeDesc: 'Введіть 5-символьний код кімнати від друга.',
    roomCodeAria: 'Код кімнати',
    joinRoomBtn: 'Приєднатися',
    openRoomsTitle: 'Відкриті кімнати',
    refresh: 'Оновити',
    noOpenRooms: 'Поки немає відкритих кімнат — створіть першу вище!',
    statusOpen: 'Відкрита',
    statusInGame: 'У грі',
    join: 'Увійти',

    // Waiting room
    waitingRegionAria: 'Кімната очікування',
    roomCodeEyebrow: 'Код кімнати',
    copyInviteLink: 'Скопіювати посилання',
    copyCode: 'Скопіювати код',
    playersCount: '{count} / {max} гравців',
    playersHeading: 'Гравці',
    addBot: '+ Додати бота',
    ready: 'Готовий',
    reconnecting: 'Перепідключення…',
    winsOne: '{count} перемога',
    winsFew: '{count} перемоги',
    winsMany: '{count} перемог',
    winsOther: '{count} перемог',
    pointsShort: '{count} очк.',
    badgeHost: 'Хост',
    badgeYou: 'Ви',
    badgeBot: 'Бот',
    remove: 'Прибрати',
    houseRulesHeading: 'Правила кімнати',
    settingsSyncLive: 'Зміни діють одразу',
    settingsHostOnly: 'Лише хост може змінювати',
    settingStackTitle: 'Стек +2 і +4',
    settingStackDesc: 'Перекидайте добір на наступного гравця',
    settingDrawUntilTitle: 'Брати, доки не зіграєш',
    settingDrawUntilDesc: 'Добирайте карти, доки не випаде підходяща',
    settingPublicTitle: 'Відкрита кімната',
    settingPublicDesc: 'Показувати кімнату у загальному списку',
    settingTimerTitle: 'Таймер ходу',
    settingTimerDesc: 'Автодобір після закінчення часу',
    timerOff: 'Вимк.',
    timerSeconds: '{n}с',
    lobbyNeedMoreHost: 'Запросіть друга або натисніть «+ Додати бота», щоб почати.',
    lobbyNeedMoreGuest: 'Очікуємо, поки приєднаються інші гравці…',
    lobbyReadyHost: 'Готово до гри: {count} гравці(в)!',
    lobbyReadyHostOne: 'Готово до гри: {count} гравець!',
    lobbyReadyHostFew: 'Готово до гри: {count} гравці!',
    lobbyReadyHostMany: 'Готово до гри: {count} гравців!',
    lobbyWaitingHostStart: 'Очікуємо, поки хост почне гру…',
    startGame: 'Почати гру',

    // Game table
    gameRegionAria: 'Ігровий стіл UNO',
    otherPlayersAria: 'Інші гравці',
    drawCardAria: 'Взяти карту',
    discardPileAria: 'Стос скидання',
    yourCardsAria: 'Ваші карти',
    drawLabel: 'Взяти',
    drawPenaltyHint: 'Взяти +{n}',
    drawKeyHint: 'Взяти (D)',
    waiting: 'Очікування…',
    turnYourTurn: 'Ваш хід!',
    turnOther: 'Хід гравця {name}',
    turnStackOrDraw: 'Перебийте +2/+4 або візьміть {n}!',
    turnMustDrawPenalty: 'Візьміть {n} штрафні карти',
    turnMustDrawPenaltyOne: 'Візьміть {n} штрафну карту',
    turnMustDrawPenaltyFew: 'Візьміть {n} штрафні карти',
    turnMustDrawPenaltyMany: 'Візьміть {n} штрафних карт',
    turnPlayOrKeep: 'Зіграйте взяту карту або залиште',
    keepAndPass: 'Залишити і пас',
    catchBtn: 'ПІЙМАТИ! +2',
    playableSuffix: ' (можна зіграти)',

    // Colors & cards
    color_red: 'Червоний',
    color_yellow: 'Жовтий',
    color_green: 'Зелений',
    color_blue: 'Синій',
    color_wild: 'Дика',
    card_skip: 'Пропуск',
    card_reverse: 'Розворот',
    card_draw2: 'Плюс два',
    card_wild: 'Дика карта',
    card_wild4: 'Дика плюс чотири',

    // Drawer
    drawerAria: 'Чат і журнал гри',
    tabChat: 'Чат',
    tabLog: 'Журнал гри',
    closeDrawerAria: 'Закрити панель',
    quickReactionsAria: 'Швидкі реакції',
    reactHurry: 'Швидше!',
    reactHurryText: 'Швидше! ⏳',
    chatPlaceholder: 'Напишіть повідомлення…',
    send: 'Надіслати',

    // Wild Color Dialog
    colorDialogTitle: 'Оберіть колір',
    colorDialogSub: 'Оберіть наступний активний колір (клавіші 1–4 або R/Y/G/B)',
    cancel: 'Скасувати',

    // Results Dialog
    resultsYouWon: 'Ви перемогли! 🎉',
    resultsOtherWon: '{name} перемагає!',
    resultsSub: 'Раунд {round} · +{points} очок отримано',
    colPlayer: 'Гравець',
    colCards: 'Карти',
    colPts: '+Очки',
    colTotal: 'Всього',
    showResults: 'Показати результати',
    playAgain: 'Грати знову',
    backToLobby: 'У лобі',
    waitingHostNextRound: 'Очікуємо, поки хост почне наступний раунд…',

    // Rules Dialog
    rulesTitleHeading: 'Короткі правила',
    closeRulesAria: 'Закрити правила',
    rulesMatchLabel: 'Збіг:',
    rulesMatchBody1: 'Кладіть карту, що збігається за ',
    rulesMatchColor: 'кольором',
    rulesMatchNumber: 'номером/символом',
    rulesMatchOrPlay: ', або зіграйте ',
    rulesMatchWild: 'Дику карту',
    rulesActionsLabel: 'Карти дії:',
    rulesActionsSkip: 'Пропуск (⊘)',
    rulesActionsSkipBody: ' пропускає наступного гравця. ',
    rulesActionsReverse: 'Розворот (⇄)',
    rulesActionsReverseBody: ' змінює напрямок гри (у грі вдвох діє як Пропуск). ',
    rulesActionsDraw: ' та ',
    rulesActionsDrawBody: ' змушують брати карти.',
    rulesStackLabel: 'Стек (за бажанням):',
    rulesStackBody1: 'Коли увімкнено, можна класти ',
    rulesStackBody2: ' на ',
    rulesStackBody3: ', або ',
    rulesStackBody4: ' на ',
    rulesUnoLabel: 'Крик UNO!:',
    rulesUnoBody1: 'Натисніть ',
    rulesUnoBody2: ' (або клавішу ',
    rulesUnoBody3: '), коли у вас залишиться 1 карта (або 2 під час вашого ходу). Якщо хтось забув, натисніть ',
    rulesUnoBody4: ' на ньому (+2 штрафні карти)!',
    rulesColorblindLabel: 'Зручність для дальтоніків:',
    rulesColorblindBody: 'Кожен колір має власну фігуру — Червоний ●, Жовтий ▲, Зелений ◆, Синій ■.',
    rulesShortcutsLabel: 'Гарячі клавіші:',
    rulesShortcutsDraw: ' взяти/пас · ',
    rulesShortcutsUno: ' сказати UNO · ',
    rulesShortcutsColor: ' обрати колір дикої карти.',

    // Toasts
    copiedToast: '{label} скопійовано!',
    copyFailToast: 'Не вдалося скопіювати — значення: {text}',
    labelRoomCode: 'Код кімнати',
    labelInviteLink: 'Посилання-запрошення',
    notConnectedToast: 'Немає зʼєднання з сервером — перепідключення…',
    reconnectedToast: 'Перепідключено до кімнати {code}!',
    sessionTakenOverToast: 'Цю гру відкрито в іншій вкладці.',
    invalidRoomCodeToast: 'Введіть коректний 5-символьний код кімнати.',
    actionFailedToast: 'Не вдалося виконати дію.',
  },
};

const SERVER_ERROR_MAP_UK = [
  [/^Room "(.+)" not found\.$/i, (_, code) => `Кімнату «${code}» не знайдено.`],
  [/^That room is already in the middle of a round\.$/i, () => 'У цій кімнаті вже триває раунд.'],
  [/^Room is full \(max 10 players\)\.$/i, () => 'Кімната заповнена (макс. 10 гравців).'],
  [/^Room is full\.$/i, () => 'Кімната заповнена.'],
  [/^Only the host can add bots\.$/i, () => 'Лише хост може додавати ботів.'],
  [/^Cannot add bots mid-round\.$/i, () => 'Не можна додавати ботів під час раунду.'],
  [/^Only the host can change room settings\.$/i, () => 'Лише хост може змінювати налаштування кімнати.'],
  [/^Cannot change settings during a round\.$/i, () => 'Не можна змінювати налаштування під час раунду.'],
  [/^Only the host can kick players\.$/i, () => 'Лише хост може видаляти гравців.'],
  [/^You cannot kick yourself\.$/i, () => 'Ви не можете видалити себе.'],
  [/^Cannot kick players during a round\.$/i, () => 'Не можна видаляти гравців під час раунду.'],
  [/^Only the host can start the game\.$/i, () => 'Лише хост може почати гру.'],
  [/^Need at least 2 players to start\.$/i, () => 'Для початку потрібно щонайменше 2 гравці.'],
  [/^Game is already in progress\.$/i, () => 'Гра вже триває.'],
  [/^Only the host can return to the lobby\.$/i, () => 'Лише хост може повернути в лобі.'],
  [/^Game is not active\.$/i, () => 'Гра зараз не активна.'],
  [/^It is not your turn\.$/i, () => 'Зараз не ваш хід.'],
  [/^Card not found in your hand\.$/i, () => 'Карту не знайдено у вашій руці.'],
  [/^That card cannot be played right now\.$/i, () => 'Цю карту зараз не можна зіграти.'],
  [/^Please pick a valid color for the Wild card\.$/i, () => 'Будь ласка, оберіть колір для дикої карти.'],
  [/^Play the drawn card or pass your turn\.$/i, () => 'Зіграйте взяту карту або пропустіть хід.'],
  [/^You must draw a card first\.$/i, () => 'Спочатку візьміть карту.'],
  [/^You can only call UNO with 1 card \(or 2 on your turn\)\.$/i, () => 'UNO можна сказати лише з 1 картою (або з 2 у ваш хід).'],
  [/^You cannot catch yourself\.$/i, () => 'Не можна піймати самого себе.'],
  [/^(.+) is not vulnerable to a UNO catch\.$/i, (_, name) => `${name} не може бути пійманий(а) за UNO.`],
  [/^You are not in a room\.$/i, () => 'Ви не в кімнаті.'],
  [/^Room no longer exists\.$/i, () => 'Кімната більше не існує.'],
  [/^You were removed by the host\.$/i, () => 'Хост видалив вас із кімнати.'],
  [/^Empty message\.$/i, () => 'Порожнє повідомлення.'],
];

const SERVER_LOG_MAP_UK = [
  [/^(.+) joined the room\.$/, (_, n) => `${n} приєднався(лася) до кімнати.`],
  [/^(.+) left the room\.$/, (_, n) => `${n} вийшов(ла) з кімнати.`],
  [/^(.+) was kicked by the host\.$/, (_, n) => `${n} було видалено хостом.`],
  [/^(.+) disconnected\.$/, (_, n) => `${n} відключився(лася).`],
  [/^(.+) is now the host\.$/, (_, n) => `${n} тепер хост.`],
  [/^Not enough players — returned to lobby\.$/, () => 'Недостатньо гравців — повернення до лобі.'],
  [/^Reshuffled the discard pile into the deck\.$/, () => 'Стос скидання перетасовано назад у колоду.'],
  [/^Round (\d+) started! Opening card is Wild — color is ([A-Z]+)!$/, (_, r, c) => `Раунд ${r} почався! Перша карта — Дика, колір: ${localizeColorWord(c)}.`],
  [/^Round (\d+) started! Opening card is (.+)\.$/, (_, r, card) => `Раунд ${r} почався! Перша карта: ${localizeCardText(card)}.`],
  [/^(.+) is skipped by the opening card!$/, (_, n) => `${n} пропускає хід через першу карту!`],
  [/^Opening Reverse! Direction is counter-clockwise\.$/, () => 'Перша карта — Розворот! Напрямок проти годинникової стрілки.'],
  [/^(.+) faces an opening \+2 \(stack or draw\)!$/, (_, n) => `${n} отримує стартову +2 (перебити або взяти)!`],
  [/^(.+) draws 2 and is skipped!$/, (_, n) => `${n} бере 2 карти і пропускає хід!`],
  [/^Returned to the room lobby\.$/, () => 'Повернення до лобі кімнати.'],
  [/^(.+) played (.+)\.$/, (_, n, card) => `${n} зіграв(ла) ${localizeCardText(card)}.`],
  [/^(.+) won Round (\d+) \(\+(\d+) pts\)!$/, (_, n, r, pts) => `${n} перемагає в раунді ${r} (+${pts} очк.)!`],
  [/^(.+) is skipped!$/, (_, n) => `${n} пропускає хід!`],
  [/^Reverse acts as Skip — (.+) goes again!$/, (_, n) => 'Розворот діє як Пропуск — ' + `${n} ходить знову!`],
  [/^Direction reversed \((clockwise|counter-clockwise)\)!$/, (_, dir) => `Напрямок змінено (${dir === 'clockwise' ? 'за годинниковою стрілкою' : 'проти годинникової стрілки'})!`],
  [/^Draw stack is now \+(\d+)! Color: ([A-Z]+)\.$/, (_, n, c) => `Стек добору тепер +${n}! Колір: ${localizeColorWord(c)}.`],
  [/^Draw stack is now \+(\d+)!$/, (_, n) => `Стек добору тепер +${n}!`],
  [/^(.+) drew (\d+) and was skipped! Color: ([A-Z]+)\.$/, (_, n, c, col) => `${n} взяв(ла) ${c} і пропустив(ла) хід! Колір: ${localizeColorWord(col)}.`],
  [/^(.+) drew (\d+) and was skipped!$/, (_, n, c) => `${n} взяв(ла) ${c} і пропустив(ла) хід!`],
  [/^(.+) drew (\d+) penalty cards!$/, (_, n, c) => `${n} взяв(ла) ${c} штрафних карт!`],
  [/^(.+) drew (\d+) cards? \(playable!\)\.$/, (_, n, c) => `${n} взяв(ла) ${c} (можна зіграти!).`],
  [/^(.+) drew (\d+) cards? and passed\.$/, (_, n, c) => `${n} взяв(ла) ${c} і паснув(ла).`],
  [/^Deck empty — (.+) passes\.$/, (_, n) => `Колода порожня — ${n} пропускає хід.`],
  [/^(.+) drew a card\.$/, (_, n) => `${n} взяв(ла) карту.`],
  [/^(.+) drew a card and passed\.$/, (_, n) => `${n} взяв(ла) карту і паснув(ла).`],
  [/^(.+) kept the drawn card and passed\.$/, (_, n) => `${n} залишив(ла) взяту карту і паснув(ла).`],
  [/^(.+) shouted UNO!$/, (_, n) => `${n} крикнув(ла) UNO!`],
  [/^(.+) caught (.+) without UNO \(\+(\d+) penalty\)!$/, (_, a, b, n) => `${a} піймав(ла) ${b} без UNO (+${n} штраф)!`],
  [/^(.+) timed out — kept drawn card\.$/, (_, n) => `${n}: час вийшов — карта залишилася.`],
  [/^(.+) timed out — auto-drawing\.$/, (_, n) => `${n}: час вийшов — автодобір.`],
];

const COLOR_MAP_UK = {
  RED: 'ЧЕРВОНИЙ',
  YELLOW: 'ЖОВТИЙ',
  GREEN: 'ЗЕЛЕНИЙ',
  BLUE: 'СИНІЙ',
  Red: 'Червоний',
  Yellow: 'Жовтий',
  Green: 'Зелений',
  Blue: 'Синій',
};

function localizeColorWord(word) {
  return COLOR_MAP_UK[word] || word;
}

function localizeCardText(text) {
  return String(text || '')
    .replace(/\b(RED|YELLOW|GREEN|BLUE|Red|Yellow|Green|Blue)\b/g, (m) => COLOR_MAP_UK[m] || m)
    .replace(/\bWild \+4\b/g, 'Дика +4')
    .replace(/\bWild\b/g, 'Дика')
    .replace(/\bSkip\b/g, 'Пропуск')
    .replace(/\bReverse\b/g, 'Розворот');
}

export function getInitialLang() {
  const saved = localStorage.getItem(STORAGE_LANG_KEY);
  if (SUPPORTED_LANGS.includes(saved)) return saved;
  return DEFAULT_LANG;
}

export function t(lang, key, vars = {}) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS[DEFAULT_LANG];
  const fallback = TRANSLATIONS[DEFAULT_LANG];
  let str = dict[key] ?? fallback[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

export function tPlural(lang, baseKey, count, vars = {}) {
  const rule = (pluralRules[lang] || pluralRules.en).select(count);
  const cap = rule[0].toUpperCase() + rule.slice(1);
  const candidate = `${baseKey}${cap}`;
  const dict = TRANSLATIONS[lang] || TRANSLATIONS[DEFAULT_LANG];
  const key = dict[candidate] !== undefined ? candidate : `${baseKey}Other`;
  return t(lang, key, { count, ...vars });
}

export function localizeServerMessage(lang, text) {
  if (lang !== 'uk' || !text) return text;
  for (const [regex, formatter] of SERVER_ERROR_MAP_UK) {
    const m = String(text).match(regex);
    if (m) return formatter(...m);
  }
  return text;
}

export function localizeLogText(lang, text) {
  if (lang !== 'uk' || !text) return text;
  for (const [regex, formatter] of SERVER_LOG_MAP_UK) {
    const m = String(text).match(regex);
    if (m) return formatter(...m);
  }
  return text;
}

export function localizeEventLabel(lang, ev) {
  if (!ev || !ev.label) return '';
  if (lang !== 'uk') return ev.label;

  const label = ev.label;
  let m;
  if ((m = label.match(/^Round (\d+)!$/))) return `Раунд ${m[1]}!`;
  if ((m = label.match(/^SKIP (.+)!$/))) return `ПРОПУСК ${m[1]}!`;
  if ((m = label.match(/^(.+) SKIPPED!$/))) return `${m[1]} ПРОПУСКАЄ!`;
  if (label === 'REVERSE!') return 'РОЗВОРОТ!';
  if (label === 'REVERSE → AGAIN!') return 'РОЗВОРОТ → ЗНОВУ!';
  if (label === 'OPENING +2!') return 'СТАРТОВІ +2!';
  if ((m = label.match(/^\+(\d+) STACK!$/))) return `СТЕК +${m[1]}!`;
  if ((m = label.match(/^\+(\d+) WILD!$/))) return `ДИКА +${m[1]}!`;
  if ((m = label.match(/^(.+) WINS!$/))) return `${m[1]} ПЕРЕМАГАЄ!`;
  if ((m = label.match(/^CAUGHT (.+)! \+(\d+)$/))) return `ПІЙМАНО ${m[1]}! +${m[2]}`;
  if ((m = label.match(/^(.+) drew (\d+)$/))) return `${m[1]} бере ${m[2]}`;
  if (label === 'Back in lobby') return 'Назад у лобі';
  if (label === 'Round ended: not enough players') return 'Раунд завершено: замало гравців';
  if ((m = label.match(/^(RED|YELLOW|GREEN|BLUE)!$/))) return `${localizeColorWord(m[1])}!`;
  return localizeCardText(label);
}
