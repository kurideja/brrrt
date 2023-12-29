import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, atomWithReset, RESET } from 'jotai/utils';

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

export const globalLabelFilterAtom = atomWithReset<string[]>([]);

export const showLabelsSettingsAtom = atom(false);

export const updateLabelAtom = atom(null, (_, set, update: ILabel) => {
  set(labelAtomFamily(update), update);
});

export const deleteLabelAtom = atom(null, (get, set, update: ILabel['uuid']) => {
  set(globalLabelFilterAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(labelIdsAtom, (prev) => prev.filter((uuid) => uuid !== update));
  set(labelNotesAtom, (prev) => prev.filter(([labelId]) => labelId !== update));
  set(labelClipsAtom, (prev) => prev.filter(([labelId]) => labelId !== update));
  set(labelTodosAtom, (prev) => prev.filter(([labelId]) => labelId !== update));
  set(labelAtomFamily({ uuid: update } as ILabel), RESET);
  labelAtomFamily.remove({ uuid: update } as ILabel);
});
