import { atomWithInitStorage } from '@/utils/jotai';
import { atom, type Atom, type PrimitiveAtom } from 'jotai';
import { atomFamily } from 'jotai/utils';

import { globalTagFilterAtom, type ITag } from './state';

type TagItemTuple = [ITag['uuid'], string];

export const tagNotesAtom = atomWithInitStorage<TagItemTuple[]>('tag-notes', []);
export const tagClipsAtom = atomWithInitStorage<TagItemTuple[]>('tag-clips', []);
export const tagTodosAtom = atomWithInitStorage<TagItemTuple[]>('tag-todos', []);

export const noteTagsAtomFamily = createRelationAtom(tagNotesAtom);
export const clipTagsAtomFamily = createRelationAtom(tagClipsAtom);
export const todoTagsAtomFamily = createRelationAtom(tagTodosAtom);

function createRelationAtom(baseAtom: PrimitiveAtom<[ITag['uuid'], string][]>) {
  return atomFamily(
    (itemId: string) =>
      atom(
        (get) => {
          const mapping = get(baseAtom);
          return mapping.filter(([_, id]) => id === itemId).map(([tagId]) => tagId);
        },
        (get, set, tagIds: ITag['uuid'][]) => {
          const newMapping = get(baseAtom).filter(([_, id]) => id !== itemId);
          const newValues = tagIds.map((tagId) => [tagId, itemId] as [ITag['uuid'], string]);
          set(baseAtom, [...newMapping, ...newValues]);
        }
      ),
    (a, b) => a === b
  );
}

export function createFilteredAtom(
  baseAtom: Atom<string[]>,
  relationAtom: Atom<[ITag['uuid'], string][]>
) {
  return atom((get) => {
    const allItems = get(baseAtom);
    const filterTags = get(globalTagFilterAtom);
    const tagItems = get(relationAtom);

    if (filterTags.length === 0) {
      return allItems;
    }

    return tagItems.filter(([tagId]) => filterTags.includes(tagId)).map(([_, itemId]) => itemId);
  });
}
