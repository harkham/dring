/**
 * French puts a space inside « » and before : ; ? and !
 * This makes it non-breaking, so that no sign ends up alone on the next line.
 */
export function spaced<T>(value: T): T {
  if (typeof value === 'string')
    return value.replace(/« /g, '«\u00a0').replace(/ (?=[»:;?!%])/g, '\u00a0') as T;
  if (typeof value === 'function') return ((...args: unknown[]) => spaced(value(...args))) as T;
  if (Array.isArray(value)) return value.map(spaced) as T;
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, spaced(v)])) as T;
  return value;
}
