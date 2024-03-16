import { useAtom } from 'jotai';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import {
  dialogCloseConfirmationCallbacksAtom,
  isDialogConfirmationOpenAtom,
} from './DialogCloseConfirmation';

export const useDialogCloseConfirmation = <T extends FieldValues>(form: UseFormReturn<T>) => {
  const [, setCbs] = useAtom(dialogCloseConfirmationCallbacksAtom);
  const [, setIsOpen] = useAtom(isDialogConfirmationOpenAtom);

  const safeClose = (handleClose: () => void) => {
    // For some reason form.formState.isDirty returns false even if fields are dirty
    const isDirty = Object.values(form.formState.dirtyFields).some(Boolean);

    if (isDirty) {
      setIsOpen(true);
      setCbs((cbs) => [...cbs, handleClose]);
    } else {
      handleClose();
    }
  };

  return { safeClose };
};
