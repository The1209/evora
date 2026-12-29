import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

const VARIANTS = {
  primary: 'bg-forest text-white hover:bg-forest-deep',
  secondary: 'border border-control bg-surface text-ink hover:bg-canvas',
  ghost: 'text-ink hover:bg-canvas',
  danger: 'border border-danger bg-surface text-danger-ink hover:bg-danger-soft',
};

export interface ButtonStyle {
  variant?: keyof typeof VARIANTS;
  size?: 'sm' | 'md' | 'icon';
}

/** À appliquer aussi aux liens qui ont l'apparence d'un bouton. */
export function buttonClass(
  { variant = 'primary', size = 'md' }: ButtonStyle = {},
  extra?: string,
) {
  return cn(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    size === 'icon'
      ? 'size-10 pointer-coarse:size-11'
      : size === 'sm'
        ? 'h-9 px-3 text-sm pointer-coarse:min-h-11'
        : 'h-10 px-4 text-sm pointer-coarse:min-h-11',
    VARIANTS[variant],
    extra,
  );
}

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyle) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />;
}

/** Bouton réduit à une icône : `label` est obligatoire pour les lecteurs d'écran. */
export function IconButton({
  label,
  variant = 'ghost',
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & ButtonStyle & { label: string }) {
  return <Button variant={variant} size="icon" aria-label={label} title={label} {...props} />;
}
