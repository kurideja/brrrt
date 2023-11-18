import { useAtomValue, type PrimitiveAtom } from 'jotai';
import { useCopyToClipboard } from 'usehooks-ts';

import { Button } from '../ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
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

  if (true) {
    return (
      <div className="relative">
        <span className="absolute mt-[-9px] ml-4 top-half-border">{transponder.label}</span>
        <Button onClick={onClick} variant="outline">
          {transponder.value}
        </Button>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button onClick={onClick}>{transponder.label}</Button>
        </TooltipTrigger>
        <TooltipContent>{transponder.value}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
