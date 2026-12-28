import { contourPaths } from '@health/ui';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { BRAND } from '@/config/brand';

const WIDTH = 1200;
const HEIGHT = 300;
const PATHS = contourPaths({ width: WIDTH, height: HEIGHT, cell: 8, levels: 18, seed: 4.2 });

/** Bandeau d'accueil : photographie configurée, sinon relief en courbes de niveau. */
export function TopoBanner({ children }: { children: ReactNode }) {
  return (
    <header className="relative overflow-hidden rounded-card bg-forest-deep text-white">
      {BRAND.headerPhoto ? (
        <Image
          src={BRAND.headerPhoto}
          alt=""
          fill
          priority
          className="object-cover opacity-45"
          sizes="100vw"
        />
      ) : (
        <svg
          aria-hidden
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="xMaxYMid slice"
          className="absolute inset-0 size-full text-sage opacity-25"
        >
          {PATHS.map((path, index) => (
            <path
              key={index}
              d={path}
              fill="none"
              stroke="currentColor"
              strokeWidth={index % 5 === 0 ? 1.6 : 0.8}
            />
          ))}
        </svg>
      )}
      <div className="relative p-5 sm:p-7">{children}</div>
    </header>
  );
}
