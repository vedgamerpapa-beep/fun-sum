const memoryStorage = new Map<string, string>();
const missingKeys = new Set<string>();

export function safeGetItem(key: string): string | null {
  if (memoryStorage.has(key)) {
    return memoryStorage.get(key) ?? null;
  }
  if (missingKeys.has(key)) {
    return null;
  }
  try {
    const val = window.localStorage.getItem(key);
    if (val !== null) {
      memoryStorage.set(key, val);
    } else {
      missingKeys.add(key);
    }
    return val;
  } catch {
    return memoryStorage.get(key) ?? null;
  }
}

export function safeSetItem(key: string, value: string): void {
  missingKeys.delete(key);
  memoryStorage.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Fallback to in-memory storage when third-party storage is restricted
  }
}

export function safeRemoveItem(key: string): void {
  memoryStorage.delete(key);
  missingKeys.add(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore restricted storage errors
  }
}

export function safeListKeysWithPrefix(prefix: string): string[] {
  const keys = new Set<string>();
  memoryStorage.forEach((_val, k) => {
    if (k.startsWith(prefix)) keys.add(k);
  });
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keys.add(key);
      }
    }
  } catch {
    // Ignore restricted storage errors
  }
  return Array.from(keys);
}
