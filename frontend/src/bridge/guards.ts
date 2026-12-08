/** Shared primitives only. Mode-specific bounds and accepted envelopes stay in their respective bridges. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
export const isNonnegativeSafeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
// C# decimal display strings may carry up to 28 fractional digits from older saves.
export const isUnsignedDecimal = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:0|[1-9]\d*)(?:\.\d{1,28})?$/.test(value);
export const isSignedDecimal = (value: unknown): value is string =>
  typeof value === 'string' && /^-?(?:0|[1-9]\d*)(?:\.\d{1,28})?$/.test(value);
export const isHyphenatedGuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
