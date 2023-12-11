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

interface Props {
  onConfirm: () => void;
  url: { host: string; port: string; pathname: string };
}

export const DeleteContextUrl = (props: Props) => {
  const { onConfirm, url } = props;

  const urlParts = [
    url.host ? url.host : <span className="text-muted-foreground">host</span>,
    Boolean(url.port) && `:${url.port}`,
    Boolean(url.pathname && url.pathname !== '/') ? (
      url.pathname
    ) : (
      <span className="text-muted-foreground">/pathname</span>
    ),
  ];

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
            This action cannot be undone. This will permanently delete the context URL from this
            label.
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
