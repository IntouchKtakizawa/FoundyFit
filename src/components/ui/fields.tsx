import { t } from '@/i18n';
import { useId, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from './primitives';
import { Icon } from './Icon';

export function Field({ label, hint, children, htmlFor, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-subtle">{hint}</p>}
    </div>
  );
}

export function TextInput({ label, hint, className, ...rest }: { label: ReactNode; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <Field label={label} hint={hint} htmlFor={id} className={className}><input id={id} className="input" {...rest} /></Field>;
}

export function TextArea({ label, hint, className, ...rest }: { label: ReactNode; hint?: ReactNode } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <Field label={label} hint={hint} htmlFor={id} className={className}><textarea id={id} rows={3} className="input resize-y" {...rest} /></Field>;
}

export function Select({ label, hint, className, children, ...rest }: { label: ReactNode; hint?: ReactNode; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className}>
      <div className="relative">
        <select id={id} className="input appearance-none pr-9" {...rest}>{children}</select>
        <Icon name="ChevronRight" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-subtle" />
      </div>
    </Field>
  );
}

/** Number input that accepts an empty value (undefined) and clamps on blur. */
export function NumberInput({ label, value, onChange, min, max, step = 1, suffix, hint, className, placeholder, id: idProp }: {
  label?: ReactNode; value: number | undefined; onChange: (v: number | undefined) => void; min?: number; max?: number; step?: number; suffix?: string; hint?: ReactNode; className?: string; placeholder?: string; id?: string;
}) {
  const auto = useId();
  const id = idProp ?? auto;
  const input = (
    <div className="relative">
      <input
        id={id} type="number" inputMode="decimal" className={cx('input', suffix && 'pr-12')} value={value ?? ''} min={min} max={max} step={step} placeholder={placeholder}
        onChange={(e) => { const v = e.target.value; onChange(v === '' ? undefined : Number(v)); }}
        onBlur={(e) => {
          if (e.target.value === '') return;
          let n = Number(e.target.value);
          if (Number.isNaN(n)) return onChange(undefined);
          if (min !== undefined) n = Math.max(min, n);
          if (max !== undefined) n = Math.min(max, n);
          onChange(n);
        }}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-subtle">{suffix}</span>}
    </div>
  );
  if (!label) return <div className={className}>{input}</div>;
  return <Field label={label} hint={hint} htmlFor={id} className={className}>{input}</Field>;
}

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label, suffix }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; suffix?: string }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface p-1" role="group" aria-label={label}>
      <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-fg disabled:opacity-40 coarse:h-10 coarse:w-10" onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min} aria-label={t('Decrease {label}', { label })}>
        <Icon name="Minus" className="h-4 w-4" />
      </button>
      <span className="num min-w-[3.5rem] text-center text-sm font-semibold" aria-live="polite">{value}{suffix ? ` ${suffix}` : ''}</span>
      <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-fg disabled:opacity-40 coarse:h-10 coarse:w-10" onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max} aria-label={t('Increase {label}', { label })}>
        <Icon name="Plus" className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label, size = 'md' }: { options: { value: T; label: ReactNode; icon?: string }[]; value: T; onChange: (v: T) => void; label: string; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-sunken p-1" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('inline-flex items-center gap-1.5 rounded-lg font-semibold transition', size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
            value === o.value ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}
        >
          {o.icon && <Icon name={o.icon} className="h-3.5 w-3.5" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <div className={cx('flex items-center justify-between gap-4 py-2', disabled && 'opacity-50')}>
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-subtle">{description}</span>}
      </label>
      <button
        id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-go' : 'bg-border')}
      >
        <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
      </button>
    </div>
  );
}

/** 1–5 scale with friendly emoji labels. Never a "score": just how you feel. */
export function Scale5({ value, onChange, label, faces, lowLabel, highLabel }: { value?: number; onChange: (v: number | undefined) => void; label: string; faces: string[]; lowLabel: string; highLabel: string }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {faces.map((f, i) => {
          const v = i + 1;
          const on = value === v;
          return (
            <button
              key={v} type="button" aria-pressed={on} aria-label={t('{label}: {v} of 5', { label, v })} onClick={() => onChange(on ? undefined : v)}
              className={cx('flex h-12 items-center justify-center rounded-xl border text-xl transition active:scale-95', on ? 'border-brand bg-brand-soft' : 'border-border bg-surface hover:border-fg/20')}
            >
              <span className={cx('transition', !on && value !== undefined && 'opacity-50 grayscale')}>{f}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-subtle"><span>{lowLabel}</span><span>{highLabel}</span></div>
    </fieldset>
  );
}

export function ChipGroup<T extends string>({ options, value, onChange, label, multiple = true }: { options: { value: T; label: ReactNode; icon?: string; color?: string }[]; value: T[]; onChange: (v: T[]) => void; label: string; multiple?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value} type="button" aria-pressed={on}
            onClick={() => onChange(multiple ? (on ? value.filter((v) => v !== o.value) : [...value, o.value]) : [o.value])}
            className={cx('chip', on && 'chip-on')}
          >
            {o.icon && <Icon name={o.icon} className="h-3.5 w-3.5" style={o.color && !on ? { color: o.color } : undefined} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
