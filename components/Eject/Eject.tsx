import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';
import { toast } from 'sonner';

import { clipsAtom } from '../Clips/state';
import { noteAtomFamily, notesAtom } from '../Notes/state';
import { globalStore, providerKeyAtom } from '../state';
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
} from '../ui/alert-dialog';
import { Button } from '../ui/button';

export const Eject = () => {
  const [_, setProviderKey] = useAtom(providerKeyAtom, { store: globalStore });
  const [_notes, setNotes] = useAtom(notesAtom);
  const [_clips, setClips] = useAtom(clipsAtom);

  const onConfirm = () => {
    localStorage.clear();
    setProviderKey({ key: nanoid() });
    setClips([]);
    // Force notes to get persisted in order not to lose reference to freshly created note
    const noteUuid = nanoid();
    setNotes([noteUuid]);
    noteAtomFamily({ uuid: noteUuid });
    toast("Pufft... and it's gone! 💺 🚀 🪂");
  };
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button>&#9167; EJECT</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Wipe out everything?</AlertDialogTitle>
          <AlertDialogDescription>
            Everything you have in this cockpit will be erased with no return 🫡
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Yes, wipe everything</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
