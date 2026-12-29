export type PetId =
  | 'snowy-owl'
  | 'royal-owl'
  | 'beaver'
  | 'horse'
  | 'cat'
  | 'capybara'
  | 'loon';

export interface PetCatalogEntry {
  id: PetId;
  nameUk: string;
  descriptionUk: string;
  spriteSrc: string;
  previewSrc: string;
  snowSpriteSrc?: string;
  dragSpriteSrc?: string;
  canRead: boolean;
  canShoot: boolean;
  canBow: boolean;
  canPlayGuitar: boolean;
  canShred: boolean;
  canGnaw: boolean;
  canBuildDam: boolean;
  canThrowMoney: boolean;
  canSitThrone: boolean;
  canSwimPool: boolean;
  canFly: boolean;
  canCastMagic: boolean;
  guitarSpriteSrc?: string;
  gnawSpriteSrc?: string;
  damSpriteSrc?: string;
  moneySpriteSrc?: string;
  throneSpriteSrc?: string;
  flySpriteSrc?: string;
  wizardSpriteSrc?: string;
  giftSpriteSrc?: string;
  hasJumpRow: boolean;
  sitDangleRatio: number;
}

export const DEFAULT_PET_ID: PetId = 'snowy-owl';

export const PET_CATALOG_ORDER: readonly PetId[] = [
  'snowy-owl',
  'royal-owl',
  'beaver',
  'horse',
  'cat',
  'capybara',
  'loon',
];

export const PET_CATALOG: Record<PetId, PetCatalogEntry> = {
  'snowy-owl': {
    id: 'snowy-owl',
    nameUk: 'Полярна сова',
    descriptionUk: 'Унікальне: дістає окуляри й книгу та читає сидячи',
    spriteSrc: '/pet/snowy-owl/sprites.png',
    previewSrc: '/pet/snowy-owl/preview.png',
    giftSpriteSrc: '/pet/snowy-owl/gift.png?v=2',
    snowSpriteSrc: '/pet/snowy-owl/snow.png?v=4',
    dragSpriteSrc: '/pet/snowy-owl/drag.png',
    flySpriteSrc: '/pet/snowy-owl/fly.png?v=1',
    wizardSpriteSrc: '/pet/snowy-owl/wizard.png?v=1',
    canRead: true,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    canThrowMoney: false,
    canSitThrone: false,
    canSwimPool: false,
    canFly: true,
    canCastMagic: true,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  'royal-owl': {
    id: 'royal-owl',
    nameUk: 'Сова "Дмитрик"',
    descriptionUk:
      'Унікальне: стріляє з лука, робить реверанс, розкидає гроші та велично сідає на золотий трон',
    spriteSrc: '/pet/royal-owl/sprites.png',
    previewSrc: '/pet/royal-owl/preview.png',
    giftSpriteSrc: '/pet/royal-owl/gift.png?v=2',
    snowSpriteSrc: '/pet/royal-owl/snow.png?v=4',
    dragSpriteSrc: '/pet/royal-owl/drag.png?v=3',
    moneySpriteSrc: '/pet/royal-owl/money.png?v=1',
    throneSpriteSrc: '/pet/royal-owl/throne.png?v=1',
    canRead: false,
    canShoot: true,
    canBow: true,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    canThrowMoney: true,
    canSitThrone: true,
    canSwimPool: false,
    canFly: false,
    canCastMagic: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  beaver: {
    id: 'beaver',
    nameUk: 'Бобер',
    descriptionUk: 'Унікальне: гризе краї карток ігор і будує грандіозну греблю з прапорцем',
    spriteSrc: '/pet/beaver/sprites.png',
    previewSrc: '/pet/beaver/preview.png',
    giftSpriteSrc: '/pet/beaver/gift.png?v=1',
    snowSpriteSrc: '/pet/beaver/snow.png',
    dragSpriteSrc: '/pet/beaver/drag.png',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: true,
    canBuildDam: true,
    canThrowMoney: false,
    canSitThrone: false,
    canSwimPool: false,
    canFly: false,
    canCastMagic: false,
    gnawSpriteSrc: '/pet/beaver/gnaw.png',
    damSpriteSrc: '/pet/beaver/dam.png',
    hasJumpRow: false,
    sitDangleRatio: 0.21,
  },
  horse: {
    id: 'horse',
    nameUk: 'Кінь',
    descriptionUk: 'Унікальне: дістає бас-гітару з-за спини й грає на чілі',
    spriteSrc: '/pet/horse/sprites.png',
    previewSrc: '/pet/horse/preview.png',
    giftSpriteSrc: '/pet/horse/gift.png?v=1',
    snowSpriteSrc: '/pet/horse/snow.png?v=2',
    dragSpriteSrc: '/pet/horse/drag.png',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: true,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    canThrowMoney: false,
    canSitThrone: false,
    canSwimPool: false,
    canFly: false,
    canCastMagic: false,
    guitarSpriteSrc: '/pet/horse/guitar.png',
    hasJumpRow: false,
    sitDangleRatio: 0.04,
  },
  cat: {
    id: 'cat',
    nameUk: 'Рудий кіт',
    descriptionUk: 'Унікальне: чіпляється кігтями за картки ігор і рве їх на клапті, як штори',
    spriteSrc: '/pet/cat/sprites.png',
    previewSrc: '/pet/cat/preview.png',
    giftSpriteSrc: '/pet/cat/gift.png?v=2',
    dragSpriteSrc: '/pet/cat/drag.png',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: true,
    canGnaw: false,
    canBuildDam: false,
    canThrowMoney: false,
    canSitThrone: false,
    canSwimPool: false,
    canFly: false,
    canCastMagic: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  capybara: {
    id: 'capybara',
    nameUk: 'Капібара',
    descriptionUk: 'Повний чіл із мандаринкою на голові — спокійно гуляє, сидить на кнопках і ловить ласощі',
    spriteSrc: '/pet/capybara/sprites.png?v=2',
    previewSrc: '/pet/capybara/preview.png',
    giftSpriteSrc: '/pet/capybara/gift.png?v=2',
    dragSpriteSrc: '/pet/capybara/drag.png',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    canThrowMoney: false,
    canSitThrone: false,
    canSwimPool: false,
    canFly: false,
    canCastMagic: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  loon: {
    id: 'loon',
    nameUk: 'Гагара',
    descriptionUk: 'Унікальне: надуває басейн і залюбки в ньому плаває, а ще пильнує за партією',
    spriteSrc: '/pet/loon/sprites.png?v=2',
    previewSrc: '/pet/loon/preview.png',
    giftSpriteSrc: '/pet/loon/gift.png?v=2',
    dragSpriteSrc: '/pet/loon/drag.png',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    canThrowMoney: false,
    canSitThrone: false,
    canSwimPool: true,
    canFly: false,
    canCastMagic: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
};

export function isValidPetId(value: unknown): value is PetId {
  return (
    value === 'snowy-owl' ||
    value === 'royal-owl' ||
    value === 'beaver' ||
    value === 'horse' ||
    value === 'cat' ||
    value === 'capybara' ||
    value === 'loon'
  );
}
