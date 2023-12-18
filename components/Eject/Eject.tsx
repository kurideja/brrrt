import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';

import { clipsAtom } from '../Clips/state';
import { noteAtomFamily, notesAtom } from '../Notes/state';
import { globalStore, providerKeyAtom } from '../state';
import { Button } from '../ui/button';
import { useToast } from '../ui/use-toast';

export const Eject = () => {
  const { toast } = useToast();
  const [_, setProviderKey] = useAtom(providerKeyAtom, { store: globalStore });
  const [_notes, setNotes] = useAtom(notesAtom);
  const [_clips, setClips] = useAtom(clipsAtom);

  const onClick = () => {
    localStorage.clear();
    setProviderKey({ key: nanoid() });
    setClips([]);
    // Force notes to get persisted in order not to lose reference to freshly created note
    const noteUuid = nanoid();
    setNotes([noteUuid]);
    noteAtomFamily({ uuid: noteUuid });
    toast({ title: "Pufft... and it's gone! 💺 🚀 🪂" });
  };

  return <Button onClick={onClick}>&#9167; EJECT</Button>;
};
