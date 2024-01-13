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

import { Button } from '../ui/button';
import { tagClipsAtom, tagNotesAtom, tagTodosAtom } from './relations';
import { tagAtomFamily, type ITag } from './state';

interface Props {
  onConfirm: () => void;
  uuid: ITag['uuid'];
}

export const DeleteTag = (props: Props) => {
  const { onConfirm, uuid } = props;
  const { title } = useAtomValue(tagAtomFamily({ uuid } as ITag));
  const tagNotes = useAtomValue(tagNotesAtom);
  const tagClips = useAtomValue(tagClipsAtom);
  const tagTodos = useAtomValue(tagTodosAtom);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">Delete clip</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete tag <span className="font-bold">{title}</span>?
          </AlertDialogTitle>
          <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          <p className="text-sm text-muted-foreground">
            Tag <span className="font-bold">{title}</span> is still used in:
          </p>
          <ul className="text-muted-foreground">
            <li>{tagNotes.length} note(s)</li>
            <li>{tagClips.length} clip(s)</li>
            <li>{tagTodos.length} todo(s)</li>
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
