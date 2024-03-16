import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, atomWithReset, RESET } from 'jotai/utils';
import { z } from 'zod';

import { tabUrlAtom } from '../state';
import { tagClipsAtom, tagNotesAtom, tagTodosAtom } from './relations';
import { TagMatchingRuleSchema } from './schema';

const baseTag = z.object({
  uuid: z.string(),
  title: z.string(),
});

const atomicTag = z.intersection(
  baseTag,
  z.object({
    type: z.literal('atomic'),
    rules: z.array(TagMatchingRuleSchema),
  })
);

const groupTag = z.intersection(
  baseTag,
  z.object({
    type: z.literal('group'),
    tags: z.array(z.string()),
  })
);

export const TagSchema = z.union([atomicTag, groupTag]);

export type Tag = z.infer<typeof TagSchema>;
export type AtomicTag = z.infer<typeof atomicTag>;
export type GroupTag = z.infer<typeof groupTag>;

export const tagAtomFamily = atomFamily(
  (tag: Tag) => {
    const { uuid } = tag;
    return atomWithInitStorage(`tag-${uuid}`, { ...tag });
  },
  (a, b) => a.uuid === b.uuid
);

export const tagIdsAtom = atomWithInitStorage<string[]>('tags', []);
export const tagSelectorQueryAtom = atomWithReset('');
export const selectedTagIdsAtom = atomWithReset<string[]>([]);

export const tagsAtom = atom((get) => {
  return get(tagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as Tag)));
});

const isAtomic = (tag: Tag): tag is AtomicTag => tag.type === 'atomic';

export const atomicTagsAtom = atom((get) => {
  return get(tagIdsAtom)
    .map((uuid) => get(tagAtomFamily({ uuid } as Tag)))
    .filter(isAtomic);
});

const isGroup = (tag: Tag): tag is GroupTag => tag.type === 'group';

export const groupTagsAtom = atom((get) => {
  return get(tagIdsAtom)
    .map((uuid) => get(tagAtomFamily({ uuid } as Tag)))
    .filter(isGroup);
});

export const selectedTagsAtom = atom((get) => {
  return get(selectedTagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as Tag)));
});

export const tagSelectorDropdownItemsAtom = atom((get) => {
  const query = get(tagSelectorQueryAtom).toLowerCase();
  const tags = get(tagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as Tag)));
  const selectedTags = get(selectedTagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as Tag)));

  return tags.filter((tag) => {
    const isSelected = selectedTags.find(({ uuid }) => uuid === tag.uuid);
    const matchesQuery = tag.title?.toLocaleLowerCase().includes(query);

    return !isSelected && matchesQuery;
  });
});

export const tagSelectorEmptyStateTypeAtom = atom<'duplicate' | 'empty' | 'suggestion' | null>(
  (get) => {
    if (get(tagSelectorDropdownItemsAtom).length > 0) {
      return null;
    }

    const query = get(tagSelectorQueryAtom).toLowerCase();

    if (query === '') {
      return 'empty';
    }

    if (get(selectedTagsAtom).some(({ title }) => title === query)) {
      return 'duplicate';
    }

    return 'suggestion';
  }
);

const tagSortFn = (a: Tag, b: Tag) => (a.title < b.title ? -1 : 1);

export const tagsByTypeAtom = atom(
  (
    get
  ): (
    | { type: GroupTag['type']; tags: GroupTag[] }
    | { type: AtomicTag['type']; tags: AtomicTag[] }
  )[] => {
    const groups = get(groupTagsAtom).slice().sort(tagSortFn);
    const atomic = get(atomicTagsAtom).slice().sort(tagSortFn);

    return [
      { type: 'group', tags: groups },
      { type: 'atomic', tags: atomic },
    ];
  }
);

export const toggledTagFilterAtom = atomWithReset<string[]>([]);

export const contextTagFilterAtom = atom((get) => {
  const tabUrl = get(tabUrlAtom);

  try {
    const url = new URL(tabUrl);
    // TODO: implement matching logic
    console.log(url);
    const tags = get(tagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as Tag)));

    const filterTags = tags.map(({ uuid }) => uuid);

    return filterTags;
  } catch (e) {
    return [];
  }
});

export const contextHydratedTagFilterAtom = atom((get) => {
  return get(contextTagFilterAtom).map((uuid) => get(tagAtomFamily({ uuid } as Tag)));
});

const fromStorage =
  typeof localStorage !== 'undefined' ? localStorage.getItem('context-url-filter-enabled') : null;
const initialIsContexUrlFilterEnabled = fromStorage ? JSON.parse(fromStorage) : { enabled: true };

export const isContexUrlFilterEnabledAtom = atomWithInitStorage(
  'context-url-filter-enabled',
  initialIsContexUrlFilterEnabled
);

export const globalTagFilterAtom = atom((get) => {
  /**
   * This code is kind of redundant.
   * In future, side panel may have manual tag filter, then this logic will be useful.
   */
  const contextFilters = get(isContexUrlFilterEnabledAtom).enabled ? get(contextTagFilterAtom) : [];
  const distinctTagIds = new Set([...get(toggledTagFilterAtom), ...contextFilters]);

  return Array.from(distinctTagIds);
});

export const updateTagAtom = atom(null, (_, set, update: Tag) => {
  set(tagAtomFamily(update), update);
});

export const deleteTagAtom = atom(null, (get, set, update: Tag['uuid']) => {
  set(toggledTagFilterAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(tagIdsAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(tagNotesAtom, (prev) => prev.filter(([tagId]) => tagId !== update));
  set(tagClipsAtom, (prev) => prev.filter(([tagId]) => tagId !== update));
  set(tagTodosAtom, (prev) => prev.filter(([tagId]) => tagId !== update));
  set(tagAtomFamily({ uuid: update } as Tag), RESET);
  tagAtomFamily.remove({ uuid: update } as Tag);
});
