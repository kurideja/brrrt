import { atomWithStorage } from 'jotai/utils';

const initialNote = `
<code>
\`\`\`
code
\`\`\`
</code>
`;

export const notesAtom = atomWithStorage<string>(
  'notes',
  localStorage.getItem('notes') || initialNote
);
