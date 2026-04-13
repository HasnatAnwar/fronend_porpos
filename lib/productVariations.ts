/** POS / product editor: optional structured fields in product.extra_data */

export type VariationDef = { key: string; values: string[] }

export function getVariationDefs(extra: Record<string, unknown> | null | undefined): VariationDef[] {
  const raw = extra?.variations
  if (!Array.isArray(raw)) return []
  const out: VariationDef[] = []
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const key = typeof o.key === 'string' ? o.key.trim() : ''
    const values = Array.isArray(o.values)
      ? o.values.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map((v) => v.trim())
      : []
    if (key && values.length) out.push({ key, values })
  }
  return out
}

export function getExtraPharmacyLabels(extra: Record<string, unknown> | null | undefined) {
  const e = extra || {}
  const composition = typeof e.composition === 'string' ? e.composition : ''
  const salt = typeof e.salt === 'string' ? e.salt : ''
  return { composition, salt }
}

/** Stable key for cart line + API */
export function formatVariationLabel(picks: Record<string, string>): string {
  const entries = Object.entries(picks)
    .filter(([, v]) => v && v.trim())
    .sort(([a], [b]) => a.localeCompare(b))
  if (entries.length === 0) return ''
  return entries.map(([k, v]) => `${k}: ${v.trim()}`).join(', ')
}

export function cartLineId(productId: number, variationLabel: string): string {
  return `${productId}::${variationLabel || 'default'}`
}
