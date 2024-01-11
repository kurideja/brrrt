import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, atomWithReset, RESET } from 'jotai/utils';

import { tabUrlAtom } from '../state';
import { labelClipsAtom, labelNotesAtom, labelTodosAtom } from './relations';

export interface IContextUrl {
  uuid: string;
  host: string;
  port: string;
  pathname: string;
}

export interface ILabel {
  uuid: string;
  title: string;
  context: IContextUrl[];
}

export const labelAtomFamily = atomFamily(
  ({ uuid, title, context }: ILabel) => {
    return atomWithInitStorage(`label-${uuid}`, { uuid, title, context });
  },
  (a, b) => a.uuid === b.uuid
);

export const labelIdsAtom = atomWithInitStorage<string[]>('labels', []);
export const labelSelectorQueryAtom = atomWithReset('');
export const selectedLabelIdsAtom = atomWithReset<string[]>([]);

export const labelsAtom = atom((get) => {
  return get(labelIdsAtom).map((uuid) => get(labelAtomFamily({ uuid } as ILabel)));
});

export const selectedLabelsAtom = atom((get) => {
  return get(selectedLabelIdsAtom).map((uuid) => get(labelAtomFamily({ uuid } as ILabel)));
});

export const labelSelectorDropdownItemsAtom = atom((get) => {
  const query = get(labelSelectorQueryAtom).toLowerCase();
  const labels = get(labelIdsAtom).map((uuid) => get(labelAtomFamily({ uuid } as ILabel)));
  const selectedLabels = get(selectedLabelIdsAtom).map((uuid) =>
    get(labelAtomFamily({ uuid } as ILabel))
  );

  return labels.filter((label) => {
    const isSelected = selectedLabels.find(({ uuid }) => uuid === label.uuid);
    const matchesQuery = label.title?.toLocaleLowerCase().includes(query);

    return !isSelected && matchesQuery;
  });
});

export const labelSelectorEmptyStateTypeAtom = atom<'duplicate' | 'empty' | 'suggestion' | null>(
  (get) => {
    if (get(labelSelectorDropdownItemsAtom).length > 0) {
      return null;
    }

    const query = get(labelSelectorQueryAtom).toLowerCase();

    if (query === '') {
      return 'empty';
    }

    if (get(selectedLabelsAtom).some(({ title }) => title === query)) {
      return 'duplicate';
    }

    return 'suggestion';
  }
);

export const sortedLabelsAtom = atom((get) => {
  return get(labelsAtom).sort((a, b) => (a.title < b.title ? -1 : 1));
});

export const toggledLabelFilterAtom = atomWithReset<string[]>([]);

export const contextLabelFilterAtom = atom((get) => {
  const assignScore = (url: URL) => (label: ILabel) => {
    let score = 0;

    label.context.forEach((ctx) => {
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

    return { uuid: label.uuid, score };
  };

  const tabUrl = get(tabUrlAtom);

  try {
    const url = new URL(tabUrl);
    const labels = get(labelIdsAtom).map((uuid) => get(labelAtomFamily({ uuid } as ILabel)));

    const filterLabels = labels
      .map(assignScore(url))
      .filter(({ score }) => score > 0)
      .sort((a, b) => a.score - b.score)
      .map(({ uuid }) => uuid);

    return filterLabels;
  } catch (e) {
    return [];
  }
});

export const contextHydratedLabelFilterAtom = atom((get) => {
  return get(contextLabelFilterAtom).map((uuid) => get(labelAtomFamily({ uuid } as ILabel)));
});

const fromStorage =
  typeof localStorage !== 'undefined' ? localStorage.getItem('context-url-filter-enabled') : null;
const initialIsContexUrlFilterEnabled = fromStorage ? JSON.parse(fromStorage) : { enabled: true };

export const isContexUrlFilterEnabledAtom = atomWithInitStorage(
  'context-url-filter-enabled',
  initialIsContexUrlFilterEnabled
);

export const globalLabelFilterAtom = atom((get) => {
  /**
   * This code is kind of redundant.
   * In future, side panel may have manual label filter, then this logic will be useful.
   */
  const contextFilters = get(isContexUrlFilterEnabledAtom).enabled
    ? get(contextLabelFilterAtom)
    : [];
  const distinctLabelIds = new Set([...get(toggledLabelFilterAtom), ...contextFilters]);

  return Array.from(distinctLabelIds);
});

export const showLabelsSettingsAtom = atom(false);

export const updateLabelAtom = atom(null, (_, set, update: ILabel) => {
  set(labelAtomFamily(update), update);
});

export const deleteLabelAtom = atom(null, (get, set, update: ILabel['uuid']) => {
  set(toggledLabelFilterAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(labelIdsAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(labelNotesAtom, (prev) => prev.filter(([labelId]) => labelId !== update));
  set(labelClipsAtom, (prev) => prev.filter(([labelId]) => labelId !== update));
  set(labelTodosAtom, (prev) => prev.filter(([labelId]) => labelId !== update));
  set(labelAtomFamily({ uuid: update } as ILabel), RESET);
  labelAtomFamily.remove({ uuid: update } as ILabel);
});
