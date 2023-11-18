import { atom, type PrimitiveAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { nanoid } from 'nanoid';

export const providerKeyAtom = atomWithStorage('provider-key', nanoid());

export type Create<AtomType, CreatorFields extends keyof AtomType> = Pick<AtomType, CreatorFields>;

export const listAtomWithStorage = <Value>(key: string, initialValue: Value[]) => {
  const pojoAtom = atomWithStorage<Value[]>(key, initialValue);
  const hydratedAtom = atom<PrimitiveAtom<Value>[]>([]);

  const derivedAtom = atom(
    (get) => {
      if (get(hydratedAtom).length === 0) {
        return get(pojoAtom).map((x) => atom(x));
      }

      return get(hydratedAtom);
    },
    (get, set, newValue: PrimitiveAtom<Value>[]) => {
      set(hydratedAtom, newValue);
      set(
        pojoAtom,
        newValue.map((x) => get(x))
      );
    }
  );

  return derivedAtom;
};
