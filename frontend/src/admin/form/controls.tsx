import type { ReactNode } from 'react';
import type { LocalizedText } from '@tiengduc/api-contracts';

const inputClass =
  'mt-1 w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] px-3 py-2 text-sm text-[#f4f0ff] outline-none focus:border-[#9382ff]/50';
const textareaClass =
  'mt-1 w-full resize-y rounded-lg border border-[#9382ff]/20 bg-[#10093a] px-3 py-2 font-mono text-xs leading-5 text-[#f4f0ff] outline-none focus:border-[#9382ff]/50';

export function Card({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="reflect-panel rounded-2xl">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#9382ff]/15 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-[#f4f0ff]">{title}</h3>
          {description && <p className="mt-1 text-[11px] text-[#918ea0]">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-xs font-bold text-[#a8a6b7]">
      <span>{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[10px] font-normal text-[#918ea0]">{hint}</span>}
      {error && <span className="mt-1 block text-[10px] font-normal text-rose-300">{error}</span>}
    </label>
  );
}

export function Row({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const grid = cols === 4 ? 'sm:grid-cols-4' : cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
  return <div className={`grid gap-3 ${grid}`}>{children}</div>;
}

export function TextInput({
  value,
  onChange,
  placeholder,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <input
      type="text"
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={`${inputClass} disabled:opacity-60`}
    />
  );
}

export function NumberInput({
  value,
  onChange,
  min = 0,
  step = 1,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  step?: number;
}) {
  return (
    <input
      type="number"
      value={Number.isFinite(value) ? value : 0}
      min={min}
      step={step}
      onChange={(event) => {
        const parsed = Number(event.target.value);
        onChange(Number.isFinite(parsed) ? parsed : 0);
      }}
      className={inputClass}
    />
  );
}

export function OptionalNumberInput({
  value,
  onChange,
  min = 0,
}: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  min?: number;
}) {
  return (
    <input
      type="number"
      value={value ?? ''}
      min={min}
      placeholder="(không bắt buộc)"
      onChange={(event) => {
        if (event.target.value === '') {
          onChange(undefined);
          return;
        }
        const parsed = Number(event.target.value);
        onChange(Number.isFinite(parsed) ? parsed : undefined);
      }}
      className={inputClass}
    />
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      rows={rows}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={textareaClass}
    />
  );
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  allowEmpty,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  allowEmpty?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      className={inputClass}
    >
      {allowEmpty && <option value="">—</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-[#a8a6b7]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-[#9382ff]/30 bg-[#10093a]"
      />
      {label}
    </label>
  );
}

export function LocalizedFields({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: LocalizedText;
  onChange: (value: LocalizedText) => void;
  rows?: number;
}) {
  const set = (key: 'vi' | 'en' | 'de', next: string) => {
    const updated: LocalizedText = { ...value, [key]: next };
    if (typeof updated.vi !== 'string') updated.vi = '';
    onChange(updated);
  };

  return (
    <div className="rounded-xl border border-[#9382ff]/15 p-3">
      <p className="text-xs font-bold text-[#a8a6b7]">{label}</p>
      <div className="mt-2 grid gap-3">
        <Field label="Tiếng Việt (bắt buộc)">
          <TextArea value={value.vi ?? ''} rows={rows} onChange={(next) => set('vi', next)} />
        </Field>
        <Row>
          <Field label="English (tuỳ chọn)">
            <TextArea value={value.en ?? ''} rows={2} onChange={(next) => set('en', next)} />
          </Field>
          <Field label="Deutsch (tuỳ chọn)">
            <TextArea value={value.de ?? ''} rows={2} onChange={(next) => set('de', next)} />
          </Field>
        </Row>
      </div>
    </div>
  );
}

/** Newline-separated list of strings. */
export function LinesField({
  label,
  hint,
  values,
  onChange,
  placeholder,
  rows = 3,
}: {
  label: string;
  hint?: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <Field label={label} hint={hint ?? 'Mỗi dòng là một giá trị.'}>
      <textarea
        value={values.join('\n')}
        rows={rows}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value.split('\n'))}
        className={textareaClass}
      />
    </Field>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border border-[#9382ff]/30 px-3 py-1.5 text-xs font-bold text-[#c8bfff] hover:bg-[#10093a]"
    >
      + {label}
    </button>
  );
}

export function RemoveButton({ label = 'Xoá', onClick }: { label?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-950/40"
    >
      {label}
    </button>
  );
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-[#9382ff]/20 p-3 text-xs text-[#918ea0]">{children}</p>;
}
