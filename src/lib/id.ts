export function uid(prefix = ''): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return prefix ? `${prefix}_${rand}` : rand;
}

/** Small deterministic hash (FNV-1a) for seeded picks such as daily challenge offers. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function seededPick<T>(items: readonly T[], count: number, seed: string): T[] {
  const arr = items.map((item, i) => ({ item, k: hashString(`${seed}:${i}`) }));
  arr.sort((a, b) => a.k - b.k);
  return arr.slice(0, Math.min(count, arr.length)).map((x) => x.item);
}
