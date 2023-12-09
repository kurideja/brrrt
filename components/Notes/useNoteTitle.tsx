import { useAtomValue } from 'jotai';

import { noteAtomFamily, notesAtom } from './state';

export const useNoteTitle = (noteId: string) => {
  const note = useAtomValue(noteAtomFamily({ uuid: noteId }));
  const notes = useAtomValue(notesAtom);

  const title = note.title || `Note #${notes.indexOf(noteId) + 1}`;

  return title;
};
