export type OmitUndefined<T extends Record<string, unknown>> = {
  [K in keyof T]: Exclude<T[K], undefined>;
};

export function omitUndefined<T extends Record<string, unknown>>(
  obj: T,
): OmitUndefined<T> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }

  return result as OmitUndefined<T>;
}
