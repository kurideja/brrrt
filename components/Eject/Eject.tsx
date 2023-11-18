import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';

import { providerKeyAtom } from '../state';
import { Button } from '../ui/button';
import { useToast } from '../ui/use-toast';

export const Eject = () => {
  const { toast } = useToast();
  const [_, setProviderKey] = useAtom(providerKeyAtom);

  const onClick = () => {
    localStorage.clear();
    setProviderKey(nanoid());
    toast({ title: "Pufft... and it's gone! 💺 🚀 🪂" });
  };

  return <Button onClick={onClick}>&#9167; EJECT</Button>;
};
