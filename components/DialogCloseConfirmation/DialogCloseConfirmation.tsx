import { atom, useAtom } from 'jotai';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';

export const isDialogConfirmationOpenAtom = atom(false);
export const dialogCloseConfirmationCallbacksAtom = atom<(() => void)[]>([]);

export const DialogCloseConfirmation = () => {
  const [isAlertOpen, setIsAlertOpen] = useAtom(isDialogConfirmationOpenAtom);
  const [callbacks, setCallbacks] = useAtom(dialogCloseConfirmationCallbacksAtom);

  const handleClose = () => {
    const cb = [...callbacks].pop();

    if (cb) {
      cb();
    }

    setIsAlertOpen(false);
  };

  const onOpenChange = (open: boolean) => {
    if (!open) {
      setCallbacks((cbs) => cbs.slice(0, cbs.length - 1));
    }

    setIsAlertOpen(open);
  };

  return (
    <AlertDialog open={isAlertOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Close without saving?</AlertDialogTitle>
          <AlertDialogDescription>
            Some data may be lost if you close the dialog without saving.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleClose}>Continue</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
