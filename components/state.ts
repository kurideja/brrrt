import { atom, createStore, type PrimitiveAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { nanoid } from 'nanoid';

export const globalStore = createStore();

export const providerKeyAtom = atomWithStorage('provider-key', { key: nanoid() });

export interface IAppConfig {
  enableUrlDetection?: boolean;
  context: 'side-panel' | 'new-tab' | 'web' | null;
}

export const appConfigAtom = atom<IAppConfig>({ context: null });

export const isSidePanelAtom = atom((get) => {
  return get(appConfigAtom).context === 'side-panel';
});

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

export const tabUrlAtom = atom<string>('');

export const compactTabUrlAtom = atom((get) => {
  const tabUrl = get(tabUrlAtom);
  if (!URL.canParse(tabUrl)) {
    return '';
  }

  const { host, port, pathname } = new URL(tabUrl);
  const portPart = port ? `:${port}` : '';
  const pathnamePart = pathname !== '/' ? pathname : '';
  return `${host}${portPart}${pathnamePart}`;
});
