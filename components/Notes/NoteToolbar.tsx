import { Input } from '@/components/ui/input';
import { Provider, useAtom } from 'jotai';
import { useCallback, type ChangeEventHandler } from 'react';

import { LabelSelector } from '../Labels/LabelSelector';
import type { ILabel } from '../Labels/state';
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
      setNote((prev) => ({ ...prev, title: e.target.value }));
    },
    [setNote]
  );

  const handleLabelSelection = (labels: ILabel['uuid'][]) => {
    setNote((prev) => ({ ...prev, labels }));
  };

  return (
    <div className="flex flex-col gap-2 bg-slate-100 p-4 rounded-b-md rounded-tr-md mb-2">
      <div className="flex flex-row gap-2 items-center">
        <Input value={note.title || ''} onChange={onTitleChange} placeholder={title} />
        <DeleteNote noteId={noteId} />
      </div>
      <div>
        <Provider>
          <LabelSelector onChange={handleLabelSelection} initialValue={note.labels} />
        </Provider>
      </div>
    </div>
  );
};
