/** A value of a characteristic as text: what is not text already (an object, a list, a JSON policy) is written out instead of showing `[object Object]`. */
export function valueText(value: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** The values of a characteristic in one line ("500 GB, 1000 GB"): each with its unit of measure when it has one. Each item is `{ value, unitOfMeasure }`. */
export function valuesText(values: { value?: unknown; unitOfMeasure?: unknown }[] | null | undefined): string {
  return (values ?? [])
    .map(v => [valueText(v?.value), valueText(v?.unitOfMeasure)].filter(Boolean).join(' '))
    .filter(Boolean)
    .join(', ');
}
