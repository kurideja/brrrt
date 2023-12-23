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
import { Trash } from 'lucide-react';

import { formatContextUrl } from './formatContextUrl';
import type { IContextUrl } from './state';

interface Props {
  onConfirm: () => void;
  url: IContextUrl;
  isEditMode: boolean;
}

export const DeleteContextUrl = (props: Props) => {
  const { onConfirm, url, isEditMode } = props;

  const urlParts = formatContextUrl(url);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" className="px-2">
          <Trash />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {urlParts}?</AlertDialogTitle>
          <AlertDialogDescription>
            {isEditMode
              ? 'Once you submit the label dialog, this context URL will be erased.'
              : `This action cannot be undone. This will permanently delete the context URL from this
            label.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Yes, delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
