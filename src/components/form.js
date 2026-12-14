// Reusable form pieces. Big touch targets, labels always visible, errors next to the field.

export function Field({ label, name, error, hint, ...props }) {
  const id = `f-${name}`;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={`h-13 w-full rounded-xl border bg-white px-4 text-lg ${
          error ? 'border-red-500' : 'border-stone-300'
        }`}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-stone-500">{hint}</p>
      )}
      <FieldError id={`${id}-err`} error={error} />
    </div>
  );
}

export function FieldError({ id, error }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="text-sm font-medium text-red-700">
      {error}
    </p>
  );
}

// A row of selectable "chips" built from real radio buttons (works with keyboard + screen readers)
export function ChipGroup({ legend, name, options, value, onChange, error }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-12 cursor-pointer items-center rounded-full border border-stone-300 bg-white px-4 has-[:checked]:border-sky-700 has-[:checked]:bg-sky-100 has-[:checked]:font-semibold has-[:checked]:text-sky-900 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-sky-700"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={String(value) === String(o.value)}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {String(value) === String(o.value) && <span aria-hidden="true" className="mr-1">✓</span>}
            {o.label}
          </label>
        ))}
      </div>
      <FieldError error={error} />
    </fieldset>
  );
}

export function SubmitButton({ pending, children, pendingLabel = 'Saving…' }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex min-h-16 w-full items-center justify-center rounded-2xl bg-sky-700 px-4 text-xl font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
