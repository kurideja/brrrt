import { atomWithStorage } from 'jotai/utils';

export function atomWithInitStorage<Value>(key: string, initialValue: Value) {
  if (typeof window !== 'undefined') {
    if (window.localStorage.getItem(key) === null) {
      window.localStorage.setItem(key, JSON.stringify(initialValue));
    }
  }

  return atomWithStorage(key, initialValue);
}
