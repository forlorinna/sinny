export function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null
}

export function integer(value: unknown, fallback: number, min = 0, max = 1_000_000) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
    ? value : fallback
}

export function decimal(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
}
