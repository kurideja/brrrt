import { useAtomValue, type PrimitiveAtom } from 'jotai';
import { useCopyToClipboard } from 'usehooks-ts';

import { Button } from '../ui/button';
import { useToast } from '../ui/use-toast';
import { isTransparentClipAtom, type IClip } from './state';

interface Props {
  clipAtom: PrimitiveAtom<IClip>;
}

export const Clip = (props: Props) => {
  const { toast } = useToast();
  const { clipAtom } = props;
  const isTransparencyMode = useAtomValue(isTransparentClipAtom);
  const [_, copy] = useCopyToClipboard();

  const clip = useAtomValue(clipAtom);

  const onClick = () => {
    copy(clip.value);
    toast({
      title: 'Copied to clipboard',
      description: clip.value,
    });
  };

  if (isTransparencyMode) {
    return (
      <Button onClick={onClick} variant="outline" className="py-4 flex flex-col">
        <span className="relative top-0 text-xs text-muted-foreground">{clip.label}</span>
        <span className="relative -top-1">{clip.value}</span>
      </Button>
    );
  }

  return <Button onClick={onClick}>{clip.label}</Button>;
};
