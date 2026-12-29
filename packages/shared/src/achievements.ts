export type AchievementCategory = 'activity' | 'streak' | 'tournament' | 'social';

export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type AchievementId =
  | 'first_game'
  | 'first_win'
  | 'five_games_variety'
  | 'ten_games_variety'
  | 'fifteen_games_variety'
  | 'games_25'
  | 'games_50'
  | 'games_100'
  | 'wins_10'
  | 'wins_25'
  | 'wins_50'
  | 'streak_3'
  | 'streak_5'
  | 'streak_10'
  | 'chess_master_10'
  | 'checkers_master_10'
  | 'durak_master_10'
  | 'tournament_champion'
  | 'tournament_dynasty_3'
  | 'first_friend'
  | 'club_5_friends'
  | 'profile_handle'
  | 'profile_pet';

export interface AchievementDefinition {
  id: AchievementId;
  titleUk: string;
  descriptionUk: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  target: number;
}

export interface AchievementGameStatInput {
  gameId: string;
  gamesPlayed: number;
  wins: number;
  bestStreak: number;
}

export interface AchievementEvaluationInput {
  stats: readonly AchievementGameStatInput[];
  trophiesCount: number;
  friendsCount?: number;
  hasHandle?: boolean;
  hasPetCustomName?: boolean;
}

export interface AchievementProgressItem {
  definition: AchievementDefinition;
  current: number;
  target: number;
  unlocked: boolean;
}

export const ACHIEVEMENT_CATEGORY_LABELS_UK: Record<AchievementCategory, string> = {
  activity: 'Активність',
  streak: 'Серії та майстерність',
  tournament: 'Турніри',
  social: 'Профіль',
};

export const ACHIEVEMENT_RARITY_LABELS_UK: Record<AchievementRarity, string> = {
  common: 'Звичайне',
  rare: 'Рідкісне',
  epic: 'Епічне',
  legendary: 'Легендарне',
};

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'first_game',
    titleUk: 'Перший хід',
    descriptionUk: 'Зіграти першу партію у будь-якій грі.',
    category: 'activity',
    rarity: 'common',
    target: 1,
  },
  {
    id: 'first_win',
    titleUk: 'Перша перемога',
    descriptionUk: 'Виграти свою першу партію.',
    category: 'activity',
    rarity: 'common',
    target: 1,
  },
  {
    id: 'five_games_variety',
    titleUk: 'Свій за столом',
    descriptionUk: 'Спробувати 5 різних ігор порталу.',
    category: 'activity',
    rarity: 'rare',
    target: 5,
  },
  {
    id: 'ten_games_variety',
    titleUk: 'Універсал',
    descriptionUk: 'Зіграти щонайменше в 10 різних ігор.',
    category: 'activity',
    rarity: 'epic',
    target: 10,
  },
  {
    id: 'fifteen_games_variety',
    titleUk: 'Колекціонер ігор',
    descriptionUk: 'Спробувати 15 різних ігор порталу.',
    category: 'activity',
    rarity: 'legendary',
    target: 15,
  },
  {
    id: 'games_25',
    titleUk: 'Завсідник',
    descriptionUk: 'Зіграти 25 партій сумарно.',
    category: 'activity',
    rarity: 'rare',
    target: 25,
  },
  {
    id: 'games_50',
    titleUk: 'Постійний гравець',
    descriptionUk: 'Зіграти 50 партій сумарно.',
    category: 'activity',
    rarity: 'epic',
    target: 50,
  },
  {
    id: 'games_100',
    titleUk: 'Ветеран столу',
    descriptionUk: 'Зіграти 100 партій сумарно.',
    category: 'activity',
    rarity: 'legendary',
    target: 100,
  },
  {
    id: 'wins_10',
    titleUk: 'Десятка',
    descriptionUk: 'Здобути 10 перемог у будь-яких іграх.',
    category: 'activity',
    rarity: 'rare',
    target: 10,
  },
  {
    id: 'wins_25',
    titleUk: 'Чверть сотні',
    descriptionUk: 'Здобути 25 перемог у будь-яких іграх.',
    category: 'activity',
    rarity: 'epic',
    target: 25,
  },
  {
    id: 'wins_50',
    titleUk: 'Майстер столу',
    descriptionUk: 'Здобути 50 перемог у будь-яких іграх.',
    category: 'activity',
    rarity: 'legendary',
    target: 50,
  },
  {
    id: 'streak_3',
    titleUk: 'В ударі',
    descriptionUk: 'Виграти 3 партії поспіль в одній грі.',
    category: 'streak',
    rarity: 'rare',
    target: 3,
  },
  {
    id: 'streak_5',
    titleUk: 'Непереможний',
    descriptionUk: 'Виграти 5 партій поспіль в одній грі.',
    category: 'streak',
    rarity: 'epic',
    target: 5,
  },
  {
    id: 'streak_10',
    titleUk: 'Легенда столу',
    descriptionUk: 'Виграти 10 партій поспіль в одній грі.',
    category: 'streak',
    rarity: 'legendary',
    target: 10,
  },
  {
    id: 'chess_master_10',
    titleUk: 'Гросмейстер',
    descriptionUk: 'Здобути 10 перемог у шахи.',
    category: 'streak',
    rarity: 'epic',
    target: 10,
  },
  {
    id: 'checkers_master_10',
    titleUk: 'Король шашок',
    descriptionUk: 'Здобути 10 перемог у шашки.',
    category: 'streak',
    rarity: 'epic',
    target: 10,
  },
  {
    id: 'durak_master_10',
    titleUk: 'Без дурнів',
    descriptionUk: 'Здобути 10 перемог у дурня.',
    category: 'streak',
    rarity: 'epic',
    target: 10,
  },
  {
    id: 'tournament_champion',
    titleUk: 'Чемпіон',
    descriptionUk: 'Здобути перший турнірний кубок.',
    category: 'tournament',
    rarity: 'epic',
    target: 1,
  },
  {
    id: 'tournament_dynasty_3',
    titleUk: 'Династія',
    descriptionUk: 'Виграти 3 турніри.',
    category: 'tournament',
    rarity: 'legendary',
    target: 3,
  },
  {
    id: 'first_friend',
    titleUk: 'Душа компанії',
    descriptionUk: 'Додати першого друга на порталі.',
    category: 'social',
    rarity: 'common',
    target: 1,
  },
  {
    id: 'club_5_friends',
    titleUk: 'Свій клуб',
    descriptionUk: 'Зібрати 5 друзів у профілі.',
    category: 'social',
    rarity: 'rare',
    target: 5,
  },
  {
    id: 'profile_handle',
    titleUk: 'Візитівка',
    descriptionUk: 'Встановити власну адресу профілю (коротке імʼя для посилання).',
    category: 'social',
    rarity: 'common',
    target: 1,
  },
  {
    id: 'profile_pet',
    titleUk: 'Вірний друг',
    descriptionUk: 'Дати власне імʼя своєму улюбленцю.',
    category: 'social',
    rarity: 'common',
    target: 1,
  },
] as const;

export function getAchievementMetric(
  id: AchievementId,
  input: AchievementEvaluationInput,
): number {
  const totalGames = input.stats.reduce((sum, s) => sum + s.gamesPlayed, 0);
  const totalWins = input.stats.reduce((sum, s) => sum + s.wins, 0);
  const distinctGames = input.stats.filter((s) => s.gamesPlayed > 0).length;
  const maxStreak = input.stats.reduce((max, s) => Math.max(max, s.bestStreak), 0);
  const chessWins = input.stats.find((s) => s.gameId === 'chess')?.wins ?? 0;
  const checkersWins = input.stats.find((s) => s.gameId === 'checkers')?.wins ?? 0;
  const durakWins = input.stats.find((s) => s.gameId === 'durak')?.wins ?? 0;

  switch (id) {
    case 'first_game':
    case 'games_25':
    case 'games_50':
    case 'games_100':
      return totalGames;
    case 'first_win':
    case 'wins_10':
    case 'wins_25':
    case 'wins_50':
      return totalWins;
    case 'five_games_variety':
    case 'ten_games_variety':
    case 'fifteen_games_variety':
      return distinctGames;
    case 'streak_3':
    case 'streak_5':
    case 'streak_10':
      return maxStreak;
    case 'chess_master_10':
      return chessWins;
    case 'checkers_master_10':
      return checkersWins;
    case 'durak_master_10':
      return durakWins;
    case 'tournament_champion':
    case 'tournament_dynasty_3':
      return input.trophiesCount;
    case 'first_friend':
    case 'club_5_friends':
      return input.friendsCount ?? 0;
    case 'profile_handle':
      return input.hasHandle ? 1 : 0;
    case 'profile_pet':
      return input.hasPetCustomName ? 1 : 0;
  }
}

export function evaluateAchievementProgress(
  input: AchievementEvaluationInput,
): AchievementProgressItem[] {
  return ACHIEVEMENTS.map((definition) => {
    const raw = Math.max(0, getAchievementMetric(definition.id, input));
    return {
      definition,
      current: Math.min(raw, definition.target),
      target: definition.target,
      unlocked: raw >= definition.target,
    };
  });
}

export function getUnlockedAchievementIds(input: AchievementEvaluationInput): AchievementId[] {
  return evaluateAchievementProgress(input)
    .filter((item) => item.unlocked)
    .map((item) => item.definition.id);
}
