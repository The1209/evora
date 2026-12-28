import { TextField } from '@health/ui';
import { useState, type ComponentProps } from 'react';

export const NEW_PASSWORD_HINT = '12 caractères au moins. Une phrase est facile à retenir.';
export const NEW_PASSWORD_ERROR =
  'Choisissez 12 à 128 caractères, sans répéter toujours les mêmes.';

/** Mot de passe affichable, pour vérifier sa saisie. */
export function PasswordField({
  showLabel = 'Afficher le mot de passe',
  maxLength = 128,
  ...props
}: Omit<ComponentProps<typeof TextField>, 'type'> & { showLabel?: string }) {
  const [isShown, setIsShown] = useState(false);
  return (
    <div>
      <TextField {...props} type={isShown ? 'text' : 'password'} required maxLength={maxLength} />
      <label className="mt-2 inline-flex items-center gap-2 text-sm text-muted">
        <input
          type="checkbox"
          className="size-4 accent-forest"
          checked={isShown}
          onChange={(event) => setIsShown(event.target.checked)}
        />
        {showLabel}
      </label>
    </div>
  );
}
