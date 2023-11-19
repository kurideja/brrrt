import { useAtomValue, type PrimitiveAtom } from 'jotai';
import { useCopyToClipboard } from 'usehooks-ts';

import { Button } from '../ui/button';
import { useToast } from '../ui/use-toast';
import { isTransparencyModeAtom, type ITransponder } from './state';

interface Props {
  transponderAtom: PrimitiveAtom<ITransponder>;
}

export const Transponder = (props: Props) => {
  const { toast } = useToast();
  const { transponderAtom } = props;
  const isTransparencyMode = useAtomValue(isTransparencyModeAtom);
  const [_, copy] = useCopyToClipboard();

  const transponder = useAtomValue(transponderAtom);

  const onClick = () => {
    copy(transponder.value);
    toast({
      title: 'Copied to clipboard',
      description: transponder.value,
    });
  };

  if (isTransparencyMode) {
    return (
      <Button onClick={onClick} variant="outline" className="py-4 flex flex-col">
        <span className="relative top-0 text-xs text-muted-foreground">{transponder.label}</span>
        <span className="relative -top-1">{transponder.value}</span>
      </Button>
    );
  }

  return <Button onClick={onClick}>{transponder.label}</Button>;
};
