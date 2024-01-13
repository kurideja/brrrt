import { Button } from '@/components/ui/button';
import { useAtomValue } from 'jotai';

import { compactTabUrlAtom, tabUrlAtom } from '../state';

interface Props {
  handleSuggestion: () => void;
}

export const LabelContextUrlSuggestion = (props: Props) => {
  const { handleSuggestion } = props;
  const tabUrl = useAtomValue(tabUrlAtom);
  const compactTabUrl = useAtomValue(compactTabUrlAtom);

  const clippedUrl =
    tabUrl.length > 30
      ? [tabUrl.slice(0, 30), '...', tabUrl.slice(tabUrl.length - 30)].join('')
      : tabUrl;

  if (!(tabUrl && compactTabUrl)) {
    return;
  }

  return (
    <div className="space-y-2">
      <div>
        <strong className="font-bold">Brrrt</strong> detected that{' '}
        <a href={tabUrl} target="_blank" className="break-all">
          {clippedUrl}
        </a>{' '}
        is currently open.
      </div>
      <Button
        type="button"
        onClick={handleSuggestion}
        className="break-all whitespace-normal h-auto min-h-[2.5rem]">
        Add {compactTabUrl}
      </Button>
    </div>
  );
};
