import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily } from 'jotai/utils';

export interface ILabel {
  uuid: string;
  title?: string;
  context?: { host: string; port: string; pathname: string }[];
}

export const labelAtomFamily = atomFamily(
  ({ uuid, title, context }: ILabel) => {
    return atomWithInitStorage(`label-${uuid}`, { uuid, title, context });
  },
  (a, b) => a.uuid === b.uuid
);

export const labelsAtom = atomWithInitStorage('labels', ['vienas', 'du']);
export const hydratedLabelsAtom = atom(
  (get) => {
    const ids = get(labelsAtom);
    return ids.map((id) => get(labelAtomFamily({ uuid: id })));
  },
  (get, set, update: string[]) => {
    set(labelsAtom, update);
  }
);
