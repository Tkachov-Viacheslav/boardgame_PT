export type ImageQualityPreset = 'auto' | 'low' | 'high';
export type ResolvedImageQuality = 'low' | 'medium' | 'high';

export interface ImageQualityProfile {
  quality: number;
  scaleFactor: number;
}

export interface ImageQualityOptionMeta {
  id: ImageQualityPreset;
  labelUk: string;
  descriptionUk: string;
}

export const IMAGE_QUALITY_STORAGE_KEY = 'boardgame_image_quality';

export const IMAGE_QUALITY_OPTIONS: readonly ImageQualityOptionMeta[] = [
  {
    id: 'auto',
    labelUk: 'Авто',
    descriptionUk: 'Підлаштовує під екран і мережу',
  },
  {
    id: 'low',
    labelUk: 'Економ',
    descriptionUk: 'Менша роздільність і трафік',
  },
  {
    id: 'high',
    labelUk: 'Висока',
    descriptionUk: 'Максимальна чіткість',
  },
];

export const IMAGE_QUALITY_PROFILES: Record<ResolvedImageQuality, ImageQualityProfile> = {
  low: { quality: 50, scaleFactor: 0.65 },
  medium: { quality: 78, scaleFactor: 1 },
  high: { quality: 92, scaleFactor: 1 },
};

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
}

type QualityListener = (preset: ImageQualityPreset) => void;
const qualityListeners = new Set<QualityListener>();

function isValidPreset(value: string | null): value is ImageQualityPreset {
  return value === 'auto' || value === 'low' || value === 'high';
}

function getNetworkConnection(): NetworkInformationLike | null {
  if (typeof navigator === 'undefined') {
    return null;
  }
  return (navigator as NavigatorWithConnection).connection ?? null;
}

export function getImageQualityPreset(): ImageQualityPreset {
  if (typeof window === 'undefined') {
    return 'auto';
  }
  try {
    const raw = window.localStorage.getItem(IMAGE_QUALITY_STORAGE_KEY);
    return isValidPreset(raw) ? raw : 'auto';
  } catch {
    return 'auto';
  }
}

export function setImageQualityPreset(preset: ImageQualityPreset): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(IMAGE_QUALITY_STORAGE_KEY, preset);
  } catch {
    // Ігноруємо обмеження приватного режиму браузера
  }
  qualityListeners.forEach((listener) => listener(preset));
}

export function subscribeImageQuality(listener: QualityListener): () => void {
  qualityListeners.add(listener);
  return () => {
    qualityListeners.delete(listener);
  };
}

export function detectNetworkQuality(): ResolvedImageQuality {
  const connection = getNetworkConnection();
  if (!connection) {
    return 'high';
  }
  if (
    connection.saveData === true ||
    connection.effectiveType === 'slow-2g' ||
    connection.effectiveType === '2g'
  ) {
    return 'low';
  }
  if (connection.effectiveType === '3g') {
    return 'medium';
  }
  return 'high';
}

export function resolveImageQuality(preset: ImageQualityPreset): ResolvedImageQuality {
  if (preset === 'auto') {
    return detectNetworkQuality();
  }
  return preset;
}

export function subscribeNetworkChange(listener: () => void): () => void {
  const connection = getNetworkConnection();
  if (!connection?.addEventListener || !connection?.removeEventListener) {
    return () => {};
  }
  connection.addEventListener('change', listener);
  return () => {
    connection.removeEventListener?.('change', listener);
  };
}
