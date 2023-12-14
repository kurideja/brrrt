import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily } from 'jotai/utils';
import { nanoid } from 'nanoid';

import type { ILabel } from '../Labels/state';

interface INote {
  uuid: string;
  html?: string;
  title?: string;
  labels?: ILabel['uuid'][];
}

export const noteAtomFamily = atomFamily(
  ({ uuid }: INote) => {
    const initialNote = `
<code># Heading 1</code>, <code>## Heading 2</code> and multiple other markdown features available.
`;
    return atomWithInitStorage(`note-${uuid}`, {
      html: initialNote,
      title: '',
      labels: [] as ILabel['uuid'][],
    });
  },
  (a, b) => a.uuid === b.uuid
);

const fromStorage = typeof localStorage !== 'undefined' ? localStorage.getItem('notes') : null;
const initialNotes = (fromStorage && JSON.parse(fromStorage)) ?? [nanoid()];

export const showNotesSettingsAtom = atom(false);

// TODO: initial value should only be taken when item in local storage does not exist.
// TODO: However, initial note with random nanoid() was used in subsequent refreshes.
export const notesAtom = atomWithInitStorage<string[]>('notes', initialNotes);
