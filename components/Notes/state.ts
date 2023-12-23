import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily } from 'jotai/utils';
import { nanoid } from 'nanoid';

import { noteLabelsAtomFamily } from '../Labels/relations';
import { labelAtomFamily, type ILabel } from '../Labels/state';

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
    const candidates = [get(baseSelectedNoteIdAtom), get(notesAtom)[get(notesAtom).length - 1]];

    const uuid = get(notesAtom).find((id) => {
      return candidates.includes(id);
    });

    if (!uuid) {
      throw new Error('[Notes]: list should have at least one item.');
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
