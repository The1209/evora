import coach from '@/assets/photos/coach.webp';
import home from '@/assets/photos/home.webp';
import nutrition from '@/assets/photos/nutrition.webp';
import recovery from '@/assets/photos/recovery.webp';
import sleep from '@/assets/photos/sleep.webp';
import sport from '@/assets/photos/sport.webp';

/** Origine et auteurs : docs/design-system/images.md. */
export const PHOTOS = { coach, home, nutrition, recovery, sleep, sport };

export type PhotoId = keyof typeof PHOTOS;
