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
import { tagUsageCountAtomFamily } from './relations';
import { tagAtomFamily, type Tag } from './state';

interface Props {
  onConfirm: () => void;
  uuid: Tag['uuid'];
}

export const DeleteTag = (props: Props) => {
  const { onConfirm, uuid } = props;
  const { title } = useAtomValue(tagAtomFamily({ uuid } as Tag));
  const { tagGroups, todos, clips, notes } = useAtomValue(tagUsageCountAtomFamily(uuid));

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">Delete tag</Button>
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
            <li>{tagGroups} tag group(s)</li>
            <li>{notes} note(s)</li>
            <li>{clips} clip(s)</li>
            <li>{todos} todo(s)</li>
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
