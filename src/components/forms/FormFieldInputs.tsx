import { useId, type ReactNode } from 'react'

export function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-4 block">
      <span className="ib-metadata mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[#696878]">{label}</span>
      {children}
    </label>
  )
}

export function TextInput({ label, value, onChange, error, warning, type = 'text', testId }: { label: string; value: string; onChange: (value: string) => void; error?: string; warning?: string; type?: string; testId?: string }) {
  const id = useId()
  const messageId = `${id}-message`
  return (
    <div className="block">
      <label htmlFor={id} className="ib-metadata mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[#696878]">{label}</label>
      <input id={id} data-testid={testId} type={type} className={`input ${error ? 'border-rose-300 bg-rose-50' : ''}`} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error || warning ? messageId : undefined} />
      <FieldMessage id={messageId} error={error} warning={warning} />
    </div>
  )
}

export function TextAreaInput({ label, value, onChange, error, warning, testId }: { label: string; value: string; onChange: (value: string) => void; error?: string; warning?: string; testId?: string }) {
  const id = useId()
  const messageId = `${id}-message`
  return (
    <div className="mt-4 block">
      <label htmlFor={id} className="ib-metadata mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[#696878]">{label}</label>
      <textarea id={id} data-testid={testId} className={`input min-h-24 ${error ? 'border-rose-300 bg-rose-50' : ''}`} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error || warning ? messageId : undefined} />
      <FieldMessage id={messageId} error={error} warning={warning} />
    </div>
  )
}

export function SelectInput({ label, value, options, onChange, error, warning, testId }: { label: string; value: string; options: [string, string][]; onChange: (value: string) => void; error?: string; warning?: string; testId?: string }) {
  const id = useId()
  const messageId = `${id}-message`
  return (
    <div className="block">
      <label htmlFor={id} className="ib-metadata mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[#696878]">{label}</label>
      <select id={id} data-testid={testId} className={`input ${error ? 'border-rose-300 bg-rose-50' : ''}`} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error || warning ? messageId : undefined}>
        {options.map(([optionValue, labelText]) => <option key={optionValue} value={optionValue}>{labelText}</option>)}
      </select>
      <FieldMessage id={messageId} error={error} warning={warning} />
    </div>
  )
}

export function FieldMessage({ error, warning, id }: { error?: string; warning?: string; id?: string }) {
  if (!error && !warning) return null
  return <div id={id} className={`mt-1 text-xs font-medium ${error ? 'text-rose-700' : 'text-amber-700'}`}>{error ?? warning}</div>
}
