export type PetId = 'snowy-owl' | 'royal-owl' | 'beaver' | 'horse' | 'cat';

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
  guitarSpriteSrc?: string;
  gnawSpriteSrc?: string;
  damSpriteSrc?: string;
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
];

export const PET_CATALOG: Record<PetId, PetCatalogEntry> = {
  'snowy-owl': {
    id: 'snowy-owl',
    nameUk: 'Полярна сова',
    descriptionUk: 'Унікальне: дістає окуляри й книгу та читає сидячи',
    spriteSrc: '/pet/owl-sprites.png?v=4',
    previewSrc: '/pet/snowy-owl-preview.png?v=2',
    snowSpriteSrc: '/pet/snowy-owl-snow.png?v=1',
    dragSpriteSrc: '/pet/snowy-owl-drag.png?v=1',
    canRead: true,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  'royal-owl': {
    id: 'royal-owl',
    nameUk: 'Сова "Дмитрик"',
    descriptionUk: 'Унікальне: стріляє з лука та робить реверанс зі зняттям корони',
    spriteSrc: '/pet/royal-owl-sprites.png?v=5',
    previewSrc: '/pet/royal-owl-preview.png?v=2',
    snowSpriteSrc: '/pet/royal-owl-snow.png?v=1',
    dragSpriteSrc: '/pet/royal-owl-drag.png?v=1',
    canRead: false,
    canShoot: true,
    canBow: true,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  beaver: {
    id: 'beaver',
    nameUk: 'Бобер',
    descriptionUk: 'Унікальне: гризе краї карток ігор і будує грандіозну греблю з прапорцем',
    spriteSrc: '/pet/beaver-sprites.png?v=4',
    previewSrc: '/pet/beaver-preview.png?v=2',
    snowSpriteSrc: '/pet/beaver-snow.png?v=1',
    dragSpriteSrc: '/pet/beaver-drag.png?v=1',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: false,
    canGnaw: true,
    canBuildDam: true,
    gnawSpriteSrc: '/pet/beaver-gnaw.png?v=1',
    damSpriteSrc: '/pet/beaver-dam.png?v=1',
    hasJumpRow: false,
    sitDangleRatio: 0.21,
  },
  horse: {
    id: 'horse',
    nameUk: 'Кінь',
    descriptionUk: 'Унікальне: дістає бас-гітару з-за спини й грає на чілі',
    spriteSrc: '/pet/horse-sprites.png?v=3',
    previewSrc: '/pet/horse-preview.png?v=2',
    snowSpriteSrc: '/pet/horse-snow.png?v=1',
    dragSpriteSrc: '/pet/horse-drag.png?v=1',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: true,
    canShred: false,
    canGnaw: false,
    canBuildDam: false,
    guitarSpriteSrc: '/pet/horse-guitar.png?v=2',
    hasJumpRow: false,
    sitDangleRatio: 0.04,
  },
  cat: {
    id: 'cat',
    nameUk: 'Рудий кіт',
    descriptionUk: 'Унікальне: чіпляється кігтями за картки ігор і рве їх на клапті, як штори',
    spriteSrc: '/pet/cat-sprites.png?v=3',
    previewSrc: '/pet/cat-preview.png?v=1',
    dragSpriteSrc: '/pet/cat-drag.png?v=1',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    canShred: true,
    canGnaw: false,
    canBuildDam: false,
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
    value === 'cat'
  );
}
