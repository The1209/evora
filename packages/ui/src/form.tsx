import { Search } from 'lucide-react';
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from './cn';

/** 16 px au doigt : en dessous, Safari zoome sur le champ et décale la page. */
const CONTROL =
  'border-control bg-surface text-ink rounded-control h-10 w-full min-w-0 border px-3 text-base sm:text-sm pointer-coarse:min-h-11 pointer-coarse:text-base placeholder:text-muted aria-invalid:border-danger';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
}

function Field({
  label,
  hint,
  error,
  id,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm">
        {label}
      </label>
      {children}
      {(error ?? hint) && (
        <p
          id={`${id}-help`}
          className={cn('mt-1.5 text-xs', error ? 'text-danger-ink' : 'text-muted')}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

const described = (id: string, { hint, error }: Pick<FieldProps, 'hint' | 'error'>) => ({
  id,
  'aria-describedby': hint || error ? `${id}-help` : undefined,
  'aria-invalid': error ? true : undefined,
});

export function TextField({
  label,
  hint,
  error,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      <input className={cn(CONTROL, className)} {...described(id, { hint, error })} {...props} />
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  error,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      <textarea
        className={cn(CONTROL, 'h-auto min-h-24 py-2', className)}
        {...described(id, { hint, error })}
        {...props}
      />
    </Field>
  );
}

export function SelectField({
  label,
  hint,
  error,
  options,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> &
  FieldProps & { options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      <select
        className={cn(CONTROL, 'select-control pr-9', className)}
        {...described(id, { hint, error })}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function SearchField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <div className="relative w-full">
      <Search
        className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted"
        aria-hidden
      />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        className={cn(CONTROL, 'pl-9')}
        {...props}
      />
    </div>
  );
}

export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm">
          {label}
        </label>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(!checked)}
        className="size-5 shrink-0 accent-forest"
      />
    </div>
  );
}

/** Choix exclusif parmi quelques options courtes. Elles passent à la ligne : aucune ne se cache hors de l'écran. */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div className="flex max-w-full flex-wrap gap-x-4 sm:gap-x-5">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex h-10 shrink-0 cursor-pointer items-center border-b-2 border-transparent text-sm whitespace-nowrap text-muted hover:text-ink has-checked:border-forest has-checked:font-medium has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-forest pointer-coarse:min-h-11"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Échelle de 1 à 5 pour les ressentis. */
export function RatingField({
  label,
  low,
  high,
  value,
  onChange,
}: {
  label: string;
  low: string;
  high: string;
  value: number | null;
  onChange: (value: number) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm">{label}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((step) => (
          <label
            key={step}
            className="relative flex h-10 cursor-pointer items-center justify-center rounded-control border border-control text-sm hover:bg-canvas has-checked:border-forest has-checked:bg-forest has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-forest pointer-coarse:min-h-11"
          >
            <input
              type="radio"
              name={name}
              checked={value === step}
              onChange={() => onChange(step)}
              aria-label={`${step} sur 5`}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {step}
          </label>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </fieldset>
  );
}
