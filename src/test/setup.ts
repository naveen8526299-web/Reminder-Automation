import '@testing-library/jest-dom/vitest';

if (typeof window !== 'undefined' && (!window.localStorage || typeof window.localStorage.clear !== 'function')) {
  const mem = new Map<string, string>();
  const storageMock: Storage = {
    get length() {
      return mem.size;
    },
    clear() {
      mem.clear();
    },
    getItem(key: string) {
      return mem.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(mem.keys())[index] ?? null;
    },
    removeItem(key: string) {
      mem.delete(key);
    },
    setItem(key: string, value: string) {
      mem.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
  Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
}
