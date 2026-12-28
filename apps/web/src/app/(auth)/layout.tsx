import Image from 'next/image';
import type { ReactNode } from 'react';
import { PHOTOS } from '@/config/photos';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[11rem_1fr] bg-surface lg:grid-cols-2 lg:grid-rows-1">
      <div className="relative lg:order-2">
        <Image
          src={PHOTOS.recovery}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover object-[30%_50%]"
        />
      </div>
      <main className="flex flex-col px-5 py-8 sm:px-10 lg:py-10">
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
