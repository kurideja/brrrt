import { atomWithStorage } from 'jotai/utils';

export function atomWithInitStorage<Value>(key: string, initialValue: Value) {
  if (typeof localStorage !== 'undefined') {
    if (localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify(initialValue));
    }
  }

  return atomWithStorage(key, initialValue);
}
