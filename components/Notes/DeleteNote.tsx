import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';

import { noteAtomFamily, notesAtom } from './state';
import { useNoteTitle } from './useNoteTitle';

interface Props {
  noteId: string;
}

export const DeleteNote = (props: Props) => {
  const { noteId } = props;
  const title = useNoteTitle(noteId);
  const [_, setNotes] = useAtom(notesAtom);

  const deleteNote = () => {
    setNotes((prev) => {
      if (prev.length === 1) {
        const newUuid = nanoid();
        noteAtomFamily({ uuid: newUuid });
        return [newUuid];
      }

      return prev.filter((uuid) => uuid !== noteId);
    });
    noteAtomFamily.remove({ uuid: noteId });
  };
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">Delete {title}?</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {title}?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the note.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={deleteNote}>Yes, delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
