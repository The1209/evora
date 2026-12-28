import { cn } from '@health/ui';
import Image from 'next/image';
import { PHOTOS, type PhotoId } from '@/config/photos';

/** Cadrage dans un bandeau large, quand le sujet n'est pas au centre. */
const POSITIONS: Partial<Record<PhotoId, string>> = {
  recovery: 'object-[center_58%]',
  sport: 'object-[center_18%]',
  sleep: 'object-[center_72%]',
};

/** Photographie sous le titre, telle quelle : aucun texte ne la recouvre. */
export function PagePhoto({ photo }: { photo: PhotoId }) {
  return (
    <div className="relative mt-3 h-24 sm:mt-5 sm:h-48">
      <Image
        src={PHOTOS[photo]}
        alt=""
        fill
        priority
        placeholder="blur"
        sizes="(min-width: 1024px) 960px, 100vw"
        className={cn('object-cover', POSITIONS[photo])}
      />
    </div>
  );
}
