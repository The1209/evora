/** Repère de marque : trois courbes de niveau concentriques. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden
    >
      <path d="M3 17c0-6 4-8 7-11s8-4 12 0 3 9 2 13-6 6-11 6S3 22 3 17Z" />
      <path d="M8 17c0-3.600 2.300-4.800 4.300-6.600s5-2.500 7.200-.2 1.800 5.400 1 7.600-3.400 3.600-6.400 3.600S8 20 8 17Z" />
      <path d="M12.500 17c.1-1.700 1-2.200 2-3s2.400-1 3.200.2.700 2.300.2 3.100-1.400 1.400-2.800 1.400-2.700-.4-2.600-1.700Z" />
    </svg>
  );
}
