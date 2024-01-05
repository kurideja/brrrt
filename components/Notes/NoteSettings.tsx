import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

export const NoteSettings = (props: Props) => {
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

  const inputId = `note-${note.uuid}-title-input`;

  return (
    <div className="flex flex-col gap-2 bg-slate-100 p-4 rounded-b-md rounded-t-none mb-2">
      <Label htmlFor={inputId}>Title</Label>
      <div className="flex flex-row gap-2 items-center">
        <Input id={inputId} value={note.title || ''} onChange={onTitleChange} placeholder={title} />
        <DeleteNote noteId={noteId} />
      </div>
      <div>
        <LabelSelector onChange={handleLabelSelection} initialValue={noteLabels} />
      </div>
    </div>
  );
};
