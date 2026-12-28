import { cn } from '@health/ui';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { PHOTOS, type PhotoId } from '@/config/photos';

/** Cadrage dans un bandeau large, quand le sujet n'est pas au centre. */
const POSITIONS: Partial<Record<PhotoId, string>> = {
  sport: 'object-[center_18%]',
  sleep: 'object-[center_72%]',
};

/** En-tête sur photographie. Le voile garantit la lisibilité du texte, quelle que soit l'image. */
export function PhotoBanner({
  photo,
  className,
  children,
}: {
  photo: PhotoId;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn('relative overflow-hidden rounded-card bg-forest-deep text-white', className)}
    >
      <Image
        src={PHOTOS[photo]}
        alt=""
        fill
        priority
        placeholder="blur"
        sizes="(min-width: 1280px) 1216px, 100vw"
        className={cn('object-cover', POSITIONS[photo])}
      />
      <div aria-hidden className="absolute inset-0 bg-forest-deep/55" />
      <div className="relative p-5 sm:p-7">{children}</div>
    </div>
  );
}
