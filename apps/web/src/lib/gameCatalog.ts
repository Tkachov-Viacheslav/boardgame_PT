import type { DurakDeckSize, GameId, TurnTimerOption } from '@boardgame/shared';

export interface CatalogGameItem {
  id: GameId;
  titleUk: string;
  playersPillUk: string;
  minPlayers: number;
  maxPlayers: number;
  summaryUk: string;
  rulesHighlightsUk: readonly string[];
}

export const GAME_ICON_SRC: Record<GameId, string> = {
  checkers: '/games/checkers.webp',
  durak: '/games/durak.webp',
  battleship: '/games/battleship.webp',
  chess: '/games/chess.webp',
  uno: '/games/uno.webp',
  domino: '/games/domino.webp',
  memory: '/games/memory.webp',
  backgammon: '/games/backgammon.webp',
  roulette: '/games/roulette.webp?v=2',
  smishno: '/games/smishno.webp',
  investigation: '/games/investigation.webp',
  tictactoe: '/games/tictactoe.webp',
  mathblitz: '/games/mathblitz.webp',
  yahtzee: '/games/yahtzee.webp?v=2',
  reversi: '/games/reversi.webp',
  corners: '/games/corners.webp',
  tetris: '/games/tetris.webp?v=2',
  cities: '/games/cities.webp',
  codenames: '/games/codenames.webp',
};

export const CATALOG_GAMES: Record<GameId, CatalogGameItem> = {
  checkers: {
    id: 'checkers',
    titleUk: 'Шашки',
    playersPillUk: '2 гравці',
    minPlayers: 2,
    maxPlayers: 2,
    summaryUk:
      'Класична дуель або Піддавки на дерев’яній дошці 8×8 з обов’язковим взяттям і дамками.',
    rulesHighlightsUk: [
      'Режими на вибір: Класичні шашки або Піддавки',
      'Обов’язкове взяття та ланцюгові стрибки за один хід',
      'Дамка рухається та б’є по всій діагоналі',
    ],
  },
  durak: {
    id: 'durak',
    titleUk: 'Дурень',
    playersPillUk: '2–6 гравців',
    minPlayers: 2,
    maxPlayers: 6,
    summaryUk:
      'Підкидний, перевідний, командний 2 на 2, із сусідами або 2 Джокерами на 36 чи 52 карти.',
    rulesHighlightsUk: [
      'Колода 36 або 52 карти з відкритим козирем під стосом',
      'Гнучкі режими: Перевідний, 2 на 2, Тільки сусіди, 2 Джокери',
      'Добір до 6 карт після кожного раунду до вичерпання колоди',
    ],
  },
  battleship: {
    id: 'battleship',
    titleUk: 'Морський бій',
    playersPillUk: '2 гравці',
    minPlayers: 2,
    maxPlayers: 2,
    summaryUk:
      'Класична морська дуель на полі 10×10 із прихованим флотом та серією пострілів.',
    rulesHighlightsUk: [
      'Класичний флот із 10 кораблів (4, 3, 2 та 1 палуба)',
      'Кораблі не торкаються один одного навіть кутами',
      'Влучний постріл дає право на додатковий хід',
    ],
  },
  chess: {
    id: 'chess',
    titleUk: 'Шахи',
    playersPillUk: '2 гравці',
    minPlayers: 2,
    maxPlayers: 2,
    summaryUk:
      'Класичні шахи 8×8 за правилами FIDE або Совині шахи 16×16 із Сотниками, Стрибунцями та новими ходами.',
    rulesHighlightsUk: [
      'Два режими: Класичні 8×8 (FIDE) та Совині шахи 16×16',
      'У Совиних шахах: Козак до 6 клітинок на першому ході, Вершник кутом 3×3, Стрибунець та Сотники з прольотом після бою',
      'Підсвітка легальних ходів, попередження про шах та автоматичний мат',
    ],
  },
  uno: {
    id: 'uno',
    titleUk: 'UNO',
    playersPillUk: '2–8 гравців',
    minPlayers: 2,
    maxPlayers: 8,
    summaryUk:
      'Динамічна карткова гра для компанії зі зміною напрямку, +2/+4, 7–0 та Jump-In!',
    rulesHighlightsUk: [
      'Класична колода зі 108 карт: хід за кольором, номіналом або дикою картою',
      'Режими: складання +2/+4, «7–0», тягни до придатної, Jump-In',
      'Натисніть «UNO!», коли лишається 1 карта, щоб уникнути штрафу +2',
    ],
  },
  domino: {
    id: 'domino',
    titleUk: 'Доміно',
    playersPillUk: '2–4 гравці',
    minPlayers: 2,
    maxPlayers: 4,
    summaryUk:
      'Затишна класика з 28 кісток: викладайте ланцюжок за номіналом і першим звільніть руку.',
    rulesHighlightsUk: [
      'Набір із 28 кісток (0–6), по 7 кісток на старті партії',
      'Добір із базару, якщо немає придатної кістки на руках',
      'Перемагає перший без кісток або з найменшою сумою при «рибі»',
    ],
  },
  memory: {
    id: 'memory',
    titleUk: 'Меморі із совами',
    playersPillUk: '2–4 гравці',
    minPlayers: 2,
    maxPlayers: 4,
    summaryUk:
      'Тепла гра на пам’ять із піксельними совами: відкривайте пари карток і збирайте найбільше збігів.',
    rulesHighlightsUk: [
      'Три розміри поля: 4×4 (8 пар), 4×5 (10 пар) та 6×6 (18 пар сов)',
      'Знайдена пара приносить бали і дає додатковий хід, а комбо-серія приносить +1, +2, +3 бали за пари поспіль',
      'Перемагає гравець із найбільшою кількістю балів',
    ],
  },
  backgammon: {
    id: 'backgammon',
    titleUk: 'Нарди',
    playersPillUk: '2 гравці',
    minPlayers: 2,
    maxPlayers: 2,
    summaryUk:
      'Короткі або довгі нарди на дерев’яній дошці: кидайте кубики, ведіть фішки до дому й виводьте першим.',
    rulesHighlightsUk: [
      'Два режими: Короткі нарди (з биттям) та Довгі нарди (з голови без биття)',
      'Дубль подвоює хід — чотири переміщення за один кидок',
      'Перемагає гравець, який першим виведе всі 15 фішок із дошки',
    ],
  },
  roulette: {
    id: 'roulette',
    titleUk: 'Рулетка',
    playersPillUk: '1–8 гравців',
    minPlayers: 1,
    maxPlayers: 8,
    summaryUk: 'Європейська рулетка з віртуальними фішками. Жодних реальних ставок.',
    rulesHighlightsUk: [
      'Класичне європейське колесо з числами 0–36',
      'Кожен починає з 1 000 віртуальних фішок',
      '2–50 раундів (за замовчуванням 10): ставки на число, колір, парність, половину, дюжину або колонку/стовпець',
    ],
  },
  smishno: {
    id: 'smishno',
    titleUk: 'Смішно-грішно',
    playersPillUk: '3–10 гравців',
    minPlayers: 3,
    maxPlayers: 10,
    summaryUk:
      'Весела карткова гра для компанії: добирайте найдотепніші білі відповіді до чорних питань або влаштуйте гадання.',
    rulesHighlightsUk: [
      'Жеребкування 2 кубиками на старті та 5 білих карток на руках',
      'Анонімне відкриття відповідей і голосування за найсмішнішу',
      'Режим «Бонус Плюс: Гадання» на 3 білих картках навіть від 1 гравця',
    ],
  },
  investigation: {
    id: 'investigation',
    titleUk: 'Кримінальне розслідування',
    playersPillUk: '2–15 гравців',
    minPlayers: 2,
    maxPlayers: 15,
    summaryUk:
      'Детективні загадки для компанії: ставте питання ведучому, збирайте +0.5 бала за кожне «Так» та розкрийте справу першим.',
    rulesHighlightsUk: [
      'Ведучий бачить умову й розгадку, а детективи — лише умову справи',
      'За кожну догадку з відповіддю «Так» гравець отримує +0.5 бала, за розкриту справу — +1 бал',
      'Той, хто розгадав справу, стає наступним ведучим (якщо ніхто — по колу)',
    ],
  },
  tictactoe: {
    id: 'tictactoe',
    titleUk: 'Хрестики-нулики',
    playersPillUk: '2 гравці',
    minPlayers: 2,
    maxPlayers: 2,
    summaryUk:
      'Класичні 3×3 або стратегічні «5 в ряд» (Гомоку) на великому полі 15×15.',
    rulesHighlightsUk: [
      'Два режими: Класичні 3×3 (3 в ряд) або 5 в ряд на полі 15×15',
      'Хрестики ходять першими, гравці ставлять позначки по черзі у вільні клітинки',
      'Перемагає той, хто першим збере неперервну лінію по горизонталі, вертикалі чи діагоналі',
    ],
  },
  mathblitz: {
    id: 'mathblitz',
    titleUk: 'Рахівниця',
    playersPillUk: '1–8 гравців',
    minPlayers: 1,
    maxPlayers: 8,
    summaryUk:
      'Арифметика на швидкість: раунди «Хто перший», спринт на час або безкінечна гра. Підтримує соло та турніри 1 на 1.',
    rulesHighlightsUk: [
      'Три режими: «Хто перший» (10/15/20 раундів), «Спринт на час» (45/60/90 с) або «Безкінечний»',
      'Чотири рівні складності: Легкий, Середній, Складний та Прогресивний',
      'Ручний ввід для числових прикладів та швидкий вибір для порівнянь і «Правда / Хиба»',
    ],
  },
  yahtzee: {
    id: 'yahtzee',
    titleUk: 'Гральні кістки',
    playersPillUk: '1–6 гравців',
    minPlayers: 1,
    maxPlayers: 6,
    summaryUk:
      'Дві гри на вибір: класичне Яцзи з 5 кубиками або швидкий Креґ із 3 кубиками та 5 раундами.',
    rulesHighlightsUk: [
      'Оберіть Яцзи або Креґ під час створення кімнати',
      '5 кубиків і до 3 кидків за хід із фіксацією потрібних граней',
      '13 комбінацій + бонус +35 за верхню секцію (63+) та +100 за повторний Яцзи',
      'У Креґу: 3 кубики, 5 раундів і один повторний кидок із фіксацією',
    ],
  },
  reversi: {
    id: 'reversi',
    titleUk: 'Реверсі',
    playersPillUk: '2 гравці',
    minPlayers: 2,
    maxPlayers: 2,
    summaryUk:
      'Класичне Отелло або Антиреверсі на дошці 8×8: затискайте ряди суперника й перевертайте фішки на свій колір.',
    rulesHighlightsUk: [
      'Два режими: Класичне Реверсі (більше фішок) або Антиреверсі (менше фішок)',
      'Кожен хід мусить перевернути щонайменше одну фішку суперника по прямій чи діагоналі',
      'Якщо у гравця немає доступних ходів, хід автоматично переходить супернику',
    ],
  },
  corners: {
    id: 'corners',
    titleUk: 'Куточки',
    playersPillUk: '2 гравці',
    minPlayers: 2,
    maxPlayers: 2,
    summaryUk:
      'Класична гра 8×8: переведіть усі 9 своїх фішок у стартовий кут суперника кроками та ланцюговими стрибками.',
    rulesHighlightsUk: [
      'Два режими: Класичні (по горизонталі й вертикалі) або З діагоналями (у 8 напрямках)',
      'За один хід можна зробити крок на сусідню клітинку або серію стрибків через будь-які фішки',
      'Коли білі заводять останню фішку, чорні отримують 1 відповідний хід для нічиєї',
    ],
  },
  tetris: {
    id: 'tetris',
    titleUk: 'Тетріс',
    playersPillUk: '1–6 гравців',
    minPlayers: 1,
    maxPlayers: 6,
    summaryUk:
      'Класичний Тетріс із сучасними механіками: Марафон, Спринт 40 ліній або Ультра 2 хв — соло чи змагання на очки.',
    rulesHighlightsUk: [
      'Три режими: Марафон (до переповнення), Спринт (40 ліній на швидкість) та Ультра (2 хв на очки)',
      'Сучасні правила: 7-bag, тінь приземлення, миттєвий скид (Пробіл) та SRS-повороти',
      'Спільна черга фігур для всіх гравців, міні-поля суперників у реальному часі та AI-боти',
    ],
  },
  cities: {
    id: 'cities',
    titleUk: 'Міста',
    playersPillUk: '1–10 гравців',
    minPlayers: 1,
    maxPlayers: 10,
    summaryUk:
      'Класична географічна гра: називайте міста на останню літеру попереднього — по всьому світу або тільки в Україні.',
    rulesHighlightsUk: [
      'Два масштаби: Увесь світ або Тільки Україна (міста й села чи лише великі міста)',
      'М’який знак «Ь», «И» та «Й» автоматично пропускаються — береться попередня літера',
      'Невідомі міста зберігаються на сервері для поповнення словника; підтримка соло та AI-ботів',
    ],
  },
  codenames: {
    id: 'codenames',
    titleUk: 'Кодові імена',
    playersPillUk: '4–12 гравців',
    minPlayers: 4,
    maxPlayers: 12,
    summaryUk:
      'Командна шпигунська гра на асоціації: капітани дають підказку одним словом, оперативники відкривають своїх агентів серед 25 карток.',
    rulesHighlightsUk: [
      'Ключ-карта 5×5 (9/8/7/1) прихована від оперативників на рівні сервера',
      'Мітки для обговорення вибору до фінального кліку та бонусна +1 спроба',
      '3 тематичні паки слів (Базовий, IT, Кіно) із захистом від повторів між партіями',
    ],
  },
};

function compareCatalogGames(a: CatalogGameItem, b: CatalogGameItem): number {
  if (a.minPlayers !== b.minPlayers) {
    return a.minPlayers - b.minPlayers;
  }
  if (a.maxPlayers !== b.maxPlayers) {
    return a.maxPlayers - b.maxPlayers;
  }
  return a.titleUk.localeCompare(b.titleUk, 'uk');
}

export const CATALOG_GAME_ORDER: readonly GameId[] = Object.values(CATALOG_GAMES)
  .sort(compareCatalogGames)
  .map((game) => game.id);

export function formatTurnTimerLabel(sec: TurnTimerOption): string {
  return sec === 0 ? 'Без ліміту' : `${sec} с`;
}

function formatRoundsUk(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod10 === 1 && mod100 !== 11) return `${count} раунд`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${count} раунди`;
  return `${count} раундів`;
}

function readConfigBool(gameConfig: unknown, key: string, fallback = false): boolean {
  if (gameConfig === null || typeof gameConfig !== 'object' || !(key in gameConfig)) {
    return fallback;
  }
  const value = (gameConfig as Record<string, unknown>)[key];
  return typeof value === 'boolean' ? value : fallback;
}

export function isTransferableDurakConfig(gameId: GameId, gameConfig: unknown): boolean {
  return gameId === 'durak' && readConfigBool(gameConfig, 'transferable', false);
}

export function getDurakDeckSize(gameId: GameId, gameConfig: unknown): DurakDeckSize {
  if (gameId !== 'durak' || gameConfig === null || typeof gameConfig !== 'object') {
    return 36;
  }
  return (gameConfig as Record<string, unknown>).deckSize === 52 ? 52 : 36;
}

export function isUnoStackingEnabled(gameId: GameId, gameConfig: unknown): boolean {
  return gameId === 'uno' && readConfigBool(gameConfig, 'stacking', true);
}

export function getEffectiveMinPlayers(gameId: GameId, gameConfig: unknown): number {
  if (
    gameId === 'smishno' &&
    gameConfig !== null &&
    typeof gameConfig === 'object' &&
    (gameConfig as Record<string, unknown>).mode === 'fortune'
  ) {
    return 1;
  }
  return CATALOG_GAMES[gameId].minPlayers;
}

export function getRoomModeBadgesUk(gameId: GameId, gameConfig: unknown): string[] {
  const badges: string[] = [];
  if (gameId === 'checkers') {
    if (readConfigBool(gameConfig, 'giveaway')) badges.push('Піддавки');
  } else if (gameId === 'durak') {
    if (readConfigBool(gameConfig, 'transferable')) badges.push('Перевідний');
    if (getDurakDeckSize(gameId, gameConfig) === 52) badges.push('52 карти');
    if (readConfigBool(gameConfig, 'teamMode')) badges.push('2 на 2');
    if (readConfigBool(gameConfig, 'neighborsOnly')) badges.push('Тільки сусіди');
    if (getDurakDeckSize(gameId, gameConfig) === 52 && readConfigBool(gameConfig, 'jokers')) {
      badges.push('2 Джокери');
    }
    if (readConfigBool(gameConfig, 'cheatMode')) badges.push('З хитрощами');
  } else if (gameId === 'uno') {
    if (readConfigBool(gameConfig, 'stacking', true)) badges.push('+2/+4 стек');
    if (readConfigBool(gameConfig, 'sevenZero')) badges.push('7–0');
    if (readConfigBool(gameConfig, 'drawUntilPlayable')) badges.push('До придатної');
    if (readConfigBool(gameConfig, 'jumpIn')) badges.push('Jump-In');
  } else if (gameId === 'chess') {
    const isOwl =
      gameConfig !== null &&
      typeof gameConfig === 'object' &&
      (gameConfig as Record<string, unknown>).variant === 'owl';
    if (isOwl) badges.push('Совині 16×16');
  } else if (gameId === 'backgammon') {
    const isLong =
      gameConfig !== null &&
      typeof gameConfig === 'object' &&
      (gameConfig as Record<string, unknown>).variant === 'long';
    badges.push(isLong ? 'Довгі' : 'Короткі');
  } else if (gameId === 'smishno') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    if (cfg.mode === 'fortune') {
      badges.push('Гадання');
    } else {
      badges.push('Класична');
      if (cfg.endMode === 'target_score' && typeof cfg.targetScore === 'number') {
        const word =
          cfg.targetScore % 10 === 1 && cfg.targetScore % 100 !== 11
            ? 'перемоги'
            : 'перемог';
        badges.push(`До ${cfg.targetScore} ${word}`);
      } else if (cfg.endMode === 'black_limit' && typeof cfg.blackCardLimit === 'number') {
        badges.push(`${cfg.blackCardLimit} чорних`);
      }
    }
  } else if (gameId === 'memory') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    const size = cfg.boardSize === '4x5' ? '4×5' : cfg.boardSize === '6x6' ? '6×6' : '4×4';
    badges.push(size);
    if (readConfigBool(gameConfig, 'comboBonus', true)) {
      badges.push('Комбо');
    }
  } else if (gameId === 'investigation') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    const targetScore = typeof cfg.targetScore === 'number' ? cfg.targetScore : 30;
    badges.push(targetScore > 0 ? `До ${targetScore} б.` : 'Вільна гра');
    const caseTimerSec = typeof cfg.caseTimerSec === 'number' ? cfg.caseTimerSec : 0;
    if (caseTimerSec > 0) {
      badges.push(`${Math.round(caseTimerSec / 60)} хв/справа`);
    }
    const customCount = typeof cfg.customCardsCount === 'number' ? cfg.customCardsCount : 0;
    if (customCount > 0) {
      badges.push(
        cfg.deckMode === 'mixed' ? `Базова + ${customCount} своїх` : `Свої (${customCount})`,
      );
    }
  } else if (gameId === 'tictactoe') {
    const isGomoku =
      gameConfig !== null &&
      typeof gameConfig === 'object' &&
      (gameConfig as Record<string, unknown>).variant === 'gomoku';
    badges.push(isGomoku ? '5 в ряд (15×15)' : 'Класичні 3×3');
  } else if (gameId === 'roulette') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    const rounds = typeof cfg.rounds === 'number' ? cfg.rounds : 10;
    badges.push(formatRoundsUk(rounds));
  } else if (gameId === 'mathblitz') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    const isSprint = cfg.mode === 'sprint';
    const isEndless = cfg.mode === 'endless';
    if (isSprint) {
      const sec = typeof cfg.sprintDurationSec === 'number' ? cfg.sprintDurationSec : 60;
      badges.push(`Спринт ${sec} с`);
    } else if (isEndless) {
      badges.push('Безкінечний режим');
    } else {
      const rounds = typeof cfg.totalRounds === 'number' ? cfg.totalRounds : 10;
      badges.push(`Хто перший · ${rounds} р.`);
    }
    const diffLabel =
      cfg.difficulty === 'easy'
        ? 'Легкий'
        : cfg.difficulty === 'hard'
          ? 'Складний'
          : cfg.difficulty === 'progressive'
            ? 'Прогресивний'
            : 'Середній';
    badges.push(diffLabel);
    if (Array.isArray(cfg.topics) && cfg.topics.length > 0) {
      badges.push(`Теми: ${cfg.topics.length}`);
    }
  } else if (gameId === 'yahtzee') {
    const isKreg =
      gameConfig !== null &&
      typeof gameConfig === 'object' &&
      (gameConfig as Record<string, unknown>).gameMode === 'kreg';
    if (isKreg) {
      badges.push('Креґ · 5 раундів');
      return badges;
    }
    const isOrdered =
      gameConfig !== null &&
      typeof gameConfig === 'object' &&
      (gameConfig as Record<string, unknown>).variant === 'ordered';
    badges.push(isOrdered ? 'По порядку' : 'Класичний');
    if (readConfigBool(gameConfig, 'yahtzeeBonus', true)) {
      badges.push('Бонус +100');
    }
  } else if (gameId === 'reversi') {
    if (readConfigBool(gameConfig, 'anti')) badges.push('Антиреверсі');
  } else if (gameId === 'corners') {
    if (readConfigBool(gameConfig, 'diagonal')) badges.push('З діагоналями');
  } else if (gameId === 'tetris') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    if (cfg.mode === 'sprint') {
      badges.push('Спринт 40 ліній');
    } else if (cfg.mode === 'ultra') {
      badges.push('Ультра 2 хв');
    } else {
      badges.push('Марафон');
    }
    const startLevel = typeof cfg.startLevel === 'number' ? cfg.startLevel : 1;
    if (startLevel > 1) {
      badges.push(`Рівень ${startLevel}+`);
    }
  } else if (gameId === 'cities') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    badges.push(cfg.scope === 'ukraine' ? 'Тільки Україна' : 'Увесь світ');
    if (readConfigBool(gameConfig, 'allowSmallSettlements', true)) {
      badges.push('Міста і села');
    } else {
      badges.push('Великі міста');
    }
    const lives =
      cfg.lives === 0 || cfg.lives === 1 || cfg.lives === 2 || cfg.lives === 3 ? cfg.lives : 3;
    badges.push(lives === 0 ? 'Безкінечний' : `${lives} життя`);
  } else if (gameId === 'codenames') {
    const cfg =
      gameConfig !== null && typeof gameConfig === 'object'
        ? (gameConfig as Record<string, unknown>)
        : {};
    const packs = Array.isArray(cfg.packs) ? cfg.packs : ['base'];
    if (packs.length > 1) {
      badges.push(`Паки: ${packs.length}`);
    } else if (packs[0] === 'it') {
      badges.push('IT та Гік');
    } else if (packs[0] === 'cinema') {
      badges.push('Кіно');
    } else {
      badges.push('Базовий');
    }
  }
  return badges;
}

export function formatTournamentBestOfUk(bestOf: number): string {
  const winsNeeded = Math.ceil(bestOf / 2);
  if (winsNeeded <= 1) return 'До 1 перемоги';
  return `До ${winsNeeded} перемог`;
}

const CODENAMES_PACK_LABELS_UK: Record<string, string> = {
  base: 'Базовий',
  it: 'IT та Гік',
  cinema: 'Кіно',
};

function getDurakDetailedModeUk(gameConfig: Record<string, unknown>): string[] {
  const deckSize = getDurakDeckSize('durak', gameConfig);
  const details: string[] = [
    readConfigBool(gameConfig, 'transferable') ? 'Перевідний' : 'Підкидний',
    deckSize === 52 ? '52 карти' : '36 карт',
  ];
  if (readConfigBool(gameConfig, 'teamMode')) details.push('2 на 2');
  if (readConfigBool(gameConfig, 'neighborsOnly')) details.push('Тільки сусіди');
  if (deckSize === 52 && readConfigBool(gameConfig, 'jokers')) details.push('2 Джокери');
  if (readConfigBool(gameConfig, 'cheatMode')) details.push('З хитрощами');
  return details;
}

function getCodenamesDetailedModeUk(gameConfig: Record<string, unknown>): string[] {
  const rawPacks = Array.isArray(gameConfig.packs) ? gameConfig.packs : ['base'];
  const labels = rawPacks
    .filter((p): p is string => typeof p === 'string')
    .map((p) => CODENAMES_PACK_LABELS_UK[p] ?? p);
  if (labels.length === 0) return ['Пак: Базовий'];
  return labels.length === 1 ? [`Пак: ${labels[0]}`] : [`Паки: ${labels.join(', ')}`];
}

export function getProfileGameModeDetailsUk(gameId: GameId, gameConfig: unknown): string[] {
  if (gameId === 'battleship') return ['Класичний 10×10'];
  if (gameId === 'domino') return ['Класичне 0–6'];
  if (!gameConfig || typeof gameConfig !== 'object' || Array.isArray(gameConfig)) {
    return [];
  }
  const cfg = gameConfig as Record<string, unknown>;
  if (gameId === 'checkers') {
    return [readConfigBool(cfg, 'giveaway') ? 'Піддавки' : 'Класичні'];
  }
  if (gameId === 'chess') {
    return [cfg.variant === 'owl' ? 'Совині 16×16' : 'Класичні 8×8'];
  }
  if (gameId === 'reversi') {
    return [readConfigBool(cfg, 'anti') ? 'Антиреверсі' : 'Класичне Отелло'];
  }
  if (gameId === 'corners') {
    return [readConfigBool(cfg, 'diagonal') ? 'З діагоналями' : 'Класичні'];
  }
  if (gameId === 'durak') return getDurakDetailedModeUk(cfg);
  if (gameId === 'uno') {
    const badges = getRoomModeBadgesUk('uno', cfg);
    return badges.length > 0 ? badges : ['Базові правила'];
  }
  if (gameId === 'memory') {
    const size = cfg.boardSize === '4x5' ? '4×5' : cfg.boardSize === '6x6' ? '6×6' : '4×4';
    return [size, readConfigBool(cfg, 'comboBonus', true) ? 'З комбо' : 'Без комбо'];
  }
  if (gameId === 'codenames') return getCodenamesDetailedModeUk(cfg);
  if (gameId === 'tetris') {
    const mode =
      cfg.mode === 'sprint'
        ? 'Спринт 40 ліній'
        : cfg.mode === 'ultra'
          ? 'Ультра 2 хв'
          : 'Марафон';
    const startLevel = typeof cfg.startLevel === 'number' ? cfg.startLevel : 1;
    return [mode, `Рівень ${startLevel}`];
  }
  return getRoomModeBadgesUk(gameId, cfg);
}
