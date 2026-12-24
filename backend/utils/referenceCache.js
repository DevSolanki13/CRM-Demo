const DEFAULT_TTL_MS = 60_000;
const store = new Map();

export async function getCachedReference(key, loader, ttlMs = DEFAULT_TTL_MS) {
  const now = Date.now();
  const entry = store.get(key);
  if (entry && entry.expiresAt > now) {
    return entry.value;
  }
  const value = await loader();
  store.set(key, { value, expiresAt: now + ttlMs });
  return value;
}

export function invalidateReferenceCache(...keys) {
  if (keys.length === 0) {
    store.clear();
    return;
  }
  for (const key of keys) {
    store.delete(key);
  }
}
