import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, atomWithReset, RESET } from 'jotai/utils';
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

const baseSelectedNoteIdAtom = atomWithReset<string | null>(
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
  (_, set, uuid: string | null) => {
    if (uuid === null) {
      localStorage.removeItem('selected-note');
      set(baseSelectedNoteIdAtom, RESET);
    } else {
      // Simple implementation in order to preserve last selected note when a new tab is opened
      // atomWithStorage doesn't fit this case because it would automatically sync selected note
      // between tabs while user may want to keep multiple notes open in different tabs
      localStorage.setItem('selected-note', uuid);
      set(baseSelectedNoteIdAtom, uuid);
    }
  }
);

export const noteFilterMaxDistanceAtom = atom((get) => {
  let maxDistance = 0;

  get(comboboxNotesAtom).forEach(({ title }) => {
    maxDistance = Math.max(maxDistance, title.length);
  });

  return maxDistance;
});

export const selectedNoteLabelsAtom = atom((get) => {
  const selectedNote = get(selectedNoteAtom);

  if (!selectedNote) {
    return [];
  }

  const labelIds = get(noteLabelsAtomFamily(selectedNote.uuid));

  return labelIds.map((uuid) => get(labelAtomFamily({ uuid } as ILabel)));
});

export const filteredNotesAtom = createFilteredAtom(notesAtom, labelNotesAtom);

export const comboboxNotesAtom = atom((get) => {
  const allNotes = get(notesAtom);

  return get(filteredNotesAtom)
    .map((uuid) => get(noteAtomFamily({ uuid })))
    .map((note) => {
      const title = note.title || `Note #${allNotes.indexOf(note.uuid) + 1}`;
      return { ...note, title };
    });
});

export const addNoteAtom = atom(null, (get, set, update: INote['uuid']) => {
  const filterLabels = get(globalLabelFilterAtom);

  set(notesAtom, (prev) => [...prev, update]);

  if (filterLabels.length > 0) {
    // Assume user wants to have a new note for the filtered context
    // This relation setting also makes the new note visible immediatelly after creation
    set(noteLabelsAtomFamily(update), filterLabels);
  }
});

export const deleteNoteAtom = atom(null, (get, set, update: INote['uuid']) => {
  set(notesAtom, (prev) => {
    if (prev.length === 1) {
      const newUuid = nanoid();
      noteAtomFamily({ uuid: newUuid });
      return [newUuid];
    }

    return prev.filter((uuid) => uuid !== update);
  });

  set(noteAtomFamily({ uuid: update }), RESET);
  set(noteLabelsAtomFamily(update), []);
  noteAtomFamily.remove({ uuid: update });
});
