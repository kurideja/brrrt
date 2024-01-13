import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, atomWithReset, RESET } from 'jotai/utils';

import { tabUrlAtom } from '../state';
import { tagClipsAtom, tagNotesAtom, tagTodosAtom } from './relations';

export interface IContextUrl {
  uuid: string;
  host: string;
  port: string;
  pathname: string;
}

export interface ITag {
  uuid: string;
  title: string;
  context: IContextUrl[];
}

export const tagAtomFamily = atomFamily(
  ({ uuid, title, context }: ITag) => {
    return atomWithInitStorage(`tag-${uuid}`, { uuid, title, context });
  },
  (a, b) => a.uuid === b.uuid
);

export const tagIdsAtom = atomWithInitStorage<string[]>('tags', []);
export const tagSelectorQueryAtom = atomWithReset('');
export const selectedTagIdsAtom = atomWithReset<string[]>([]);

export const tagsAtom = atom((get) => {
  return get(tagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as ITag)));
});

export const selectedTagsAtom = atom((get) => {
  return get(selectedTagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as ITag)));
});

export const tagSelectorDropdownItemsAtom = atom((get) => {
  const query = get(tagSelectorQueryAtom).toLowerCase();
  const tags = get(tagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as ITag)));
  const selectedTags = get(selectedTagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as ITag)));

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

export const sortedTagsAtom = atom((get) => {
  return get(tagsAtom).sort((a, b) => (a.title < b.title ? -1 : 1));
});

export const toggledTagFilterAtom = atomWithReset<string[]>([]);

export const contextTagFilterAtom = atom((get) => {
  const assignScore = (url: URL) => (tag: ITag) => {
    let score = 0;

    tag.context.forEach((ctx) => {
      const isPathnameMatching = () => {
        const isEmptyPathname = !ctx.pathname || ctx.pathname === '/';
        if (isEmptyPathname) {
          // If host is explicitly set, empty pathname may be important
          return url.host === ctx.host && url.pathname === ctx.pathname;
        } else {
          return ctx.pathname.startsWith(url.pathname);
        }
      };

      const isPortMatching = () => {
        const isEmptyPort = !ctx.port;
        if (isEmptyPort) {
          // If host is explicitly set, empty port may be important
          return url.host === ctx.host && url.port === ctx.port;
        } else {
          return ctx.port.startsWith(url.port);
        }
      };

      const matches = [ctx.host === url.host, isPathnameMatching(), isPortMatching()];

      score += matches.filter(Boolean).length;
    });

    return { uuid: tag.uuid, score };
  };

  const tabUrl = get(tabUrlAtom);

  try {
    const url = new URL(tabUrl);
    const tags = get(tagIdsAtom).map((uuid) => get(tagAtomFamily({ uuid } as ITag)));

    const filterTags = tags
      .map(assignScore(url))
      .filter(({ score }) => score > 0)
      .sort((a, b) => a.score - b.score)
      .map(({ uuid }) => uuid);

    return filterTags;
  } catch (e) {
    return [];
  }
});

export const contextHydratedTagFilterAtom = atom((get) => {
  return get(contextTagFilterAtom).map((uuid) => get(tagAtomFamily({ uuid } as ITag)));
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

export const showTagSettingsAtom = atom(false);

export const updateTagAtom = atom(null, (_, set, update: ITag) => {
  set(tagAtomFamily(update), update);
});

export const deleteTagAtom = atom(null, (get, set, update: ITag['uuid']) => {
  set(toggledTagFilterAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(tagIdsAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(tagNotesAtom, (prev) => prev.filter(([tagId]) => tagId !== update));
  set(tagClipsAtom, (prev) => prev.filter(([tagId]) => tagId !== update));
  set(tagTodosAtom, (prev) => prev.filter(([tagId]) => tagId !== update));
  set(tagAtomFamily({ uuid: update } as ITag), RESET);
  tagAtomFamily.remove({ uuid: update } as ITag);
});
