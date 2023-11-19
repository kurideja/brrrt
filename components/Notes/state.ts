import { atomWithStorage } from 'jotai/utils';

export const notesAtom = atomWithStorage<string>('notes', '🥱');
