'use client';

import Image from 'next/image';
import { useImageQuality } from '@/hooks/useImageQuality';

export interface AdaptiveImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  className?: string;
  priority?: boolean;
  draggable?: boolean;
}

export function AdaptiveImage({
  src,
  alt,
  width,
  height,
  sizes,
  className,
  priority = false,
  draggable,
}: AdaptiveImageProps): React.JSX.Element {
  const { profile } = useImageQuality();
  const isEconomy = profile.scaleFactor < 1;

  const requestWidth = isEconomy
    ? Math.max(32, Math.round(width * profile.scaleFactor))
    : width;
  const requestHeight = isEconomy
    ? Math.max(32, Math.round(height * profile.scaleFactor))
    : height;
  const resolvedSizes = isEconomy ? `${requestWidth}px` : (sizes ?? `${width}px`);

  return (
    <Image
      src={src}
      alt={alt}
      width={requestWidth}
      height={requestHeight}
      sizes={resolvedSizes}
      quality={profile.quality}
      priority={priority}
      draggable={draggable}
      className={className}
    />
  );
}
