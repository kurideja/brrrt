import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';

import { globalStore, providerKeyAtom } from '../state';
import { Button } from '../ui/button';
import { useToast } from '../ui/use-toast';

export const Eject = () => {
  const { toast } = useToast();
  const [_, setProviderKey] = useAtom(providerKeyAtom, { store: globalStore });

  const onClick = () => {
    localStorage.clear();
    setProviderKey({ key: nanoid() });
    toast({ title: "Pufft... and it's gone! 💺 🚀 🪂" });
  };

  return <Button onClick={onClick}>&#9167; EJECT</Button>;
};
