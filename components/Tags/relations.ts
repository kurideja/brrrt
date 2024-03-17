import { atomWithInitStorage } from '@/utils/jotai';
import { atom, type Atom, type PrimitiveAtom } from 'jotai';
import { atomFamily } from 'jotai/utils';

import { globalTagFilterAtom, type Tag } from './state';

type TagItemTuple = [Tag['uuid'], string];

export const tagNotesAtom = atomWithInitStorage<TagItemTuple[]>('tag-notes', []);
export const tagClipsAtom = atomWithInitStorage<TagItemTuple[]>('tag-clips', []);
export const tagTodosAtom = atomWithInitStorage<TagItemTuple[]>('tag-todos', []);

export const noteTagsAtomFamily = createRelationAtom(tagNotesAtom);
export const clipTagsAtomFamily = createRelationAtom(tagClipsAtom);
export const todoTagsAtomFamily = createRelationAtom(tagTodosAtom);

function createRelationAtom(baseAtom: PrimitiveAtom<[Tag['uuid'], string][]>) {
  return atomFamily(
    (itemId: string) =>
      atom(
        (get) => {
          const mapping = get(baseAtom);
          return mapping.filter(([_, id]) => id === itemId).map(([tagId]) => tagId);
        },
        (get, set, tagIds: Tag['uuid'][]) => {
          const newMapping = get(baseAtom).filter(([_, id]) => id !== itemId);
          const newValues = tagIds.map((tagId) => [tagId, itemId] as [Tag['uuid'], string]);
          set(baseAtom, [...newMapping, ...newValues]);
        }
      ),
    (a, b) => a === b
  );
}

export function createFilteredAtom(
  baseAtom: Atom<string[]>,
  relationAtom: Atom<[Tag['uuid'], string][]>
) {
  return atom((get) => {
    const allItems = get(baseAtom);
    const filterTags = get(globalTagFilterAtom);
    const tagItems = get(relationAtom);

    if (filterTags.length === 0) {
      return allItems;
    }

    const filteredItems = tagItems
      .filter(([tagId]) => filterTags.includes(tagId))
      .map(([_, itemId]) => itemId);

    return Array.from(new Set(filteredItems));
  });
}
