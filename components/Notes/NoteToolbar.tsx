import { Input } from '@/components/ui/input';
import { useAtom } from 'jotai';
import { useCallback, type ChangeEventHandler } from 'react';

import { LabelSelector } from '../Labels/LabelSelector';
import { DeleteNote } from './DeleteNote';
import { noteAtomFamily } from './state';
import { useNoteTitle } from './useNoteTitle';

interface Props {
  noteId: string;
}

export const NoteToolbar = (props: Props) => {
  const { noteId } = props;
  const [note, setNote] = useAtom(noteAtomFamily({ uuid: noteId }));
  const title = useNoteTitle(noteId);

  const onTitleChange: ChangeEventHandler<HTMLInputElement> = useCallback(
    (e) => {
      setNote({ ...note, title: e.target.value });
    },
    [note, setNote]
  );

  return (
    <div className="flex flex-col gap-2 bg-slate-100 p-4 rounded-b-md">
      <div className="flex flex-row gap-2 items-center">
        <Input value={note.title || ''} onChange={onTitleChange} placeholder={title} />
        <DeleteNote noteId={noteId} />
      </div>
      <div>
        <LabelSelector />
      </div>
    </div>
  );
};
