/**
 * Tiny JSON key/value store. Falls back to memory when localStorage is
 * unavailable (private mode, blocked cookies, Node tests).
 */
export function createStorage(prefix = 'borgohub:') {
  let backend = null;
  try {
    const ls = globalThis.localStorage;
    const probe = `${prefix}__probe`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    backend = ls;
  } catch {
    backend = null;
  }
  const memory = new Map();

  return {
    get(key, fallback = null) {
      try {
        const raw = backend ? backend.getItem(prefix + key) : memory.get(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      const raw = JSON.stringify(value);
      try {
        if (backend) backend.setItem(prefix + key, raw);
        else memory.set(key, raw);
      } catch {
        memory.set(key, raw);
      }
    },
  };
}
