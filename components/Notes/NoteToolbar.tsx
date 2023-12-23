import { Input } from '@/components/ui/input';
import { useAtom } from 'jotai';
import { useCallback, type ChangeEventHandler } from 'react';

import { LabelSelector } from '../Labels/LabelSelector';
import { noteLabelsAtomFamily } from '../Labels/relations';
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
  const [noteLabels, setNoteLabels] = useAtom(noteLabelsAtomFamily(noteId));
  const title = useNoteTitle(noteId);

  const onTitleChange: ChangeEventHandler<HTMLInputElement> = useCallback(
    (e) => {
      setNote((prev) => ({ ...prev, title: e.target.value }));
    },
    [setNote]
  );

  const handleLabelSelection = (labels: ILabel['uuid'][]) => {
    setNoteLabels(labels);
  };

  return (
    <div className="flex flex-col gap-2 bg-slate-100 p-4 rounded-b-md rounded-tr-md mb-2">
      <div className="flex flex-row gap-2 items-center">
        <Input value={note.title || ''} onChange={onTitleChange} placeholder={title} />
        <DeleteNote noteId={noteId} />
      </div>
      <div>
        <LabelSelector onChange={handleLabelSelection} initialValue={noteLabels} />
      </div>
    </div>
  );
};
