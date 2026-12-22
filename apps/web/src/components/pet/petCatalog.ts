export type PetId = 'snowy-owl' | 'royal-owl' | 'beaver' | 'horse';

export interface PetCatalogEntry {
  id: PetId;
  nameUk: string;
  descriptionUk: string;
  spriteSrc: string;
  previewSrc: string;
  canRead: boolean;
  canShoot: boolean;
  canBow: boolean;
  canPlayGuitar: boolean;
  guitarSpriteSrc?: string;
  hasJumpRow: boolean;
  sitDangleRatio: number;
}

export const DEFAULT_PET_ID: PetId = 'snowy-owl';

export const PET_CATALOG_ORDER: readonly PetId[] = [
  'snowy-owl',
  'royal-owl',
  'beaver',
  'horse',
];

export const PET_CATALOG: Record<PetId, PetCatalogEntry> = {
  'snowy-owl': {
    id: 'snowy-owl',
    nameUk: 'Снігове совеня',
    descriptionUk: 'Унікальне: на кнопках дістає окуляри, книгу й сидить читає',
    spriteSrc: '/pet/owl-sprites.png?v=3',
    previewSrc: '/pet/snowy-owl-preview.png?v=1',
    canRead: true,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  'royal-owl': {
    id: 'royal-owl',
    nameUk: 'Королівська сова',
    descriptionUk: 'Унікальне: стріляє з лука та робить реверанс зі зняттям корони',
    spriteSrc: '/pet/royal-owl-sprites.png?v=2',
    previewSrc: '/pet/royal-owl-preview.png?v=1',
    canRead: false,
    canShoot: true,
    canBow: true,
    canPlayGuitar: false,
    hasJumpRow: true,
    sitDangleRatio: 0.165,
  },
  beaver: {
    id: 'beaver',
    nameUk: 'Бобер',
    descriptionUk: 'Заповзятий бобер, який бадьоро гуляє порталом і сидить на кнопках',
    spriteSrc: '/pet/beaver-sprites.png?v=3',
    previewSrc: '/pet/beaver-preview.png?v=1',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: false,
    hasJumpRow: false,
    sitDangleRatio: 0.21,
  },
  horse: {
    id: 'horse',
    nameUk: 'Кінь',
    descriptionUk: 'Унікальне: дістає бас-гітару з-за спини й грає на чілі',
    spriteSrc: '/pet/horse-sprites.png?v=2',
    previewSrc: '/pet/horse-preview.png?v=1',
    canRead: false,
    canShoot: false,
    canBow: false,
    canPlayGuitar: true,
    guitarSpriteSrc: '/pet/horse-guitar.png?v=1',
    hasJumpRow: false,
    sitDangleRatio: 0.04,
  },
};

export function isValidPetId(value: unknown): value is PetId {
  return (
    value === 'snowy-owl' ||
    value === 'royal-owl' ||
    value === 'beaver' ||
    value === 'horse'
  );
}
