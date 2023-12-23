import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily } from 'jotai/utils';
import { nanoid } from 'nanoid';

import { createFilteredAtom, labelNotesAtom, noteLabelsAtomFamily } from '../Labels/relations';
import { globalLabelFilterAtom, labelAtomFamily, type ILabel } from '../Labels/state';

export interface INote {
  uuid: string;
  html?: string;
  title?: string;
}

export const noteAtomFamily = atomFamily(
  ({ uuid }: INote) => {
    const initialNote = `
<code># Heading 1</code>, <code>## Heading 2</code> and multiple other markdown features available.
`;
    return atomWithInitStorage(`note-${uuid}`, {
      uuid,
      html: initialNote,
      title: '',
    });
  },
  (a, b) => a.uuid === b.uuid
);

const fromStorage = typeof localStorage !== 'undefined' ? localStorage.getItem('notes') : null;
const initialNotes = (fromStorage && JSON.parse(fromStorage)) ?? [nanoid()];

export const showNotesSettingsAtom = atom(false);

export const notesAtom = atomWithInitStorage<string[]>('notes', initialNotes);

const baseSelectedNoteIdAtom = atom<string | null>(
  typeof localStorage !== 'undefined' ? localStorage.getItem('selected-note') : null
);

export const selectedNoteAtom = atom(
  (get) => {
    const candidates = [
      get(baseSelectedNoteIdAtom),
      get(filteredNotesAtom)[get(filteredNotesAtom).length - 1],
    ];

    const uuid = get(filteredNotesAtom).find((id) => {
      return candidates.includes(id);
    });

    if (!uuid) {
      return null;
    }

    return get(noteAtomFamily({ uuid }));
  },
  (_, set, uuid: string) => {
    set(baseSelectedNoteIdAtom, uuid);
    // Simple implementation in order to preserve last selected note when a new tab is opened
    localStorage.setItem('selected-note', uuid);
  }
);

export const selectedNoteLabelsAtom = atom((get) => {
  const selectedNote = get(selectedNoteAtom);

  if (!selectedNote) {
    return [];
  }

  const labelIds = get(noteLabelsAtomFamily(selectedNote.uuid));

  return labelIds.map((uuid) => get(labelAtomFamily({ uuid } as ILabel)));
});

export const filteredNotesAtom = createFilteredAtom(notesAtom, labelNotesAtom);

export const addNoteAtom = atom(null, (get, set, update: INote['uuid']) => {
  const filterLabels = get(globalLabelFilterAtom);

  set(notesAtom, (prev) => [...prev, update]);

  if (filterLabels.length > 0) {
    // Assume user wants to have a new note for the filtered context
    // This relation setting also makes the new note visible immediatelly after creation
    set(noteLabelsAtomFamily(update), filterLabels);
  }
});
