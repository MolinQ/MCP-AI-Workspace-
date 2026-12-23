import { createJSONStorage } from 'zustand/middleware';

export function createSafeStorage<T>() {
  return createJSONStorage<T>(() => ({
    getItem: (name) => {
      try {
        return localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        localStorage.setItem(name, value);
      } catch {
        return;
      }
    },
    removeItem: (name) => {
      try {
        localStorage.removeItem(name);
      } catch {
        return;
      }
    },
  }));
}
