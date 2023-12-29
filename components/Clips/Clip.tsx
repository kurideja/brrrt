import { useAtom, useAtomValue } from 'jotai';
import { Edit } from 'lucide-react';
import { useCopyToClipboard } from 'usehooks-ts';

import { Button } from '../ui/button';
import { useToast } from '../ui/use-toast';
import { ClipDialog } from './ClipDialog';
import {
  clipAtomFamily,
  deleteClipAtom,
  isTransparentClipAtom,
  showClipSettingsAtom,
  type IClip,
} from './state';

interface Props {
  uuid: IClip['uuid'];
}

export const Clip = (props: Props) => {
  const { toast } = useToast();
  const { uuid } = props;
  const isTransparencyMode = useAtomValue(isTransparentClipAtom);
  const [_, copy] = useCopyToClipboard();
  const showSettings = useAtomValue(showClipSettingsAtom);
  const [, deleteClip] = useAtom(deleteClipAtom);

  const clip = useAtomValue(clipAtomFamily({ uuid } as IClip));

  const onClick = () => {
    copy(clip.value);
    toast({
      title: 'Copied to clipboard',
      description: clip.value,
    });
  };

  const handleDelete = () => {
    deleteClip(clip.uuid);
  };

  if (isTransparencyMode && showSettings) {
    return (
      <ClipDialog clip={clip} onDelete={handleDelete}>
        <Button variant="outline">
          <div className="py-4 flex flex-col">
            <span className="relative top-0 text-xs text-muted-foreground">{clip.label}</span>
            <span className="relative -top-1">{clip.value}</span>
          </div>
          <Edit className="ml-2" />
        </Button>
      </ClipDialog>
    );
  }

  if (isTransparencyMode) {
    return (
      <Button onClick={onClick} variant="outline" className="py-4 flex flex-col">
        <span className="relative top-0 text-xs text-muted-foreground">{clip.label}</span>
        <span className="relative -top-1">{clip.value}</span>
      </Button>
    );
  }

  if (showSettings) {
    return (
      <ClipDialog clip={clip} onDelete={handleDelete}>
        <Button variant="outline">
          {clip.label}
          <Edit className="ml-2" />
        </Button>
      </ClipDialog>
    );
  }
  return <Button onClick={onClick}>{clip.label}</Button>;
};
