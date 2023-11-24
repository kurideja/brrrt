import { atomWithStorage } from 'jotai/utils';

const initialNote =
  localStorage.getItem('notes') ??
  `
<code># Heading 1</code>, <code>## Heading 2</code> and multiple other markdown features available.
`;

export const notesAtom = atomWithStorage<{ html: string }>('notes', { html: initialNote });
