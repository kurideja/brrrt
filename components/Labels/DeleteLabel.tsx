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
import { useAtomValue } from 'jotai';
import { Trash } from 'lucide-react';

import { Button } from '../ui/button';
import { labelClipsAtom, labelNotesAtom, labelTodosAtom } from './relations';
import { labelAtomFamily, type ILabel } from './state';

interface Props {
  onConfirm: () => void;
  uuid: ILabel['uuid'];
}

export const DeleteLabel = (props: Props) => {
  const { onConfirm, uuid } = props;
  const { title } = useAtomValue(labelAtomFamily({ uuid } as ILabel));
  const labelNotes = useAtomValue(labelNotesAtom);
  const labelClips = useAtomValue(labelClipsAtom);
  const labelTodos = useAtomValue(labelTodosAtom);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="h-7 px-1">
          <Trash size={16} />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete label <span className="font-bold">{title}</span>?
          </AlertDialogTitle>
          <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          <p className="text-sm text-muted-foreground">
            Label <span className="font-bold">{title}</span> is still used in:
          </p>
          <ul className="text-muted-foreground">
            <li>{labelNotes.length} note(s)</li>
            <li>{labelClips.length} clip(s)</li>
            <li>{labelTodos.length} todo(s)</li>
          </ul>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Yes, delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
