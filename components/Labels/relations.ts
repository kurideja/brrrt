import { atomWithInitStorage } from '@/utils/jotai';
import { atom, type Atom, type PrimitiveAtom } from 'jotai';
import { atomFamily } from 'jotai/utils';

import type { INote } from '../Notes/state';
import { globalLabelFilterAtom, type ILabel } from './state';

type LabelNoteTuple = [ILabel['uuid'], INote['uuid']];

export const labelNotesAtom = atomWithInitStorage<LabelNoteTuple[]>('label-notes', []);
export const labelClipsAtom = atomWithInitStorage<LabelNoteTuple[]>('label-clips', []);
export const labelTodosAtom = atomWithInitStorage<LabelNoteTuple[]>('label-todos', []);

export const noteLabelsAtomFamily = createRelationAtom(labelNotesAtom);
export const clipLabelsAtomFamily = createRelationAtom(labelClipsAtom);
export const todoLabelsAtomFamily = createRelationAtom(labelTodosAtom);

function createRelationAtom(baseAtom: PrimitiveAtom<[ILabel['uuid'], string][]>) {
  return atomFamily(
    (itemId: string) =>
      atom(
        (get) => {
          const mapping = get(baseAtom);
          return mapping.filter(([_, id]) => id === itemId).map(([labelId]) => labelId);
        },
        (get, set, labelIds: ILabel['uuid'][]) => {
          const newMapping = get(baseAtom).filter(([_, id]) => id !== itemId);
          const newValues = labelIds.map(
            (labelId) => [labelId, itemId] as [ILabel['uuid'], string]
          );
          set(baseAtom, [...newMapping, ...newValues]);
        }
      ),
    (a, b) => a === b
  );
}

export function createFilteredAtom(
  baseAtom: Atom<string[]>,
  relationAtom: Atom<[ILabel['uuid'], string][]>
) {
  return atom((get) => {
    const allItems = get(baseAtom);
    const filterLabels = get(globalLabelFilterAtom);
    const labelItems = get(relationAtom);

    if (filterLabels.length === 0) {
      return allItems;
    }

    return labelItems
      .filter(([labelId]) => filterLabels.includes(labelId))
      .map(([_, itemId]) => itemId);
  });
}
