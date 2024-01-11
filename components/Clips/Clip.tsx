import { useAtom, useAtomValue } from 'jotai';
import { Edit, Link } from 'lucide-react';
import normalizeUrl from 'normalize-url';
import type { MouseEventHandler } from 'react';
import { toast } from 'sonner';
import { useCopyToClipboard } from 'usehooks-ts';

import { globalStore, isSidePanelAtom } from '../state';
import { getCurrentTab } from '../TabUrl/utils';
import { Button } from '../ui/button';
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
  const { uuid } = props;
  const isTransparencyMode = useAtomValue(isTransparentClipAtom);
  const [_, copy] = useCopyToClipboard();
  const showSettings = useAtomValue(showClipSettingsAtom);
  const [, deleteClip] = useAtom(deleteClipAtom);
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });

  const clip = useAtomValue(clipAtomFamily({ uuid } as IClip));

  const onClick = () => {
    copy(clip.value);
    toast('Copied to clipboard', {
      description: clip.value,
    });
  };

  const onAnchorClick =
    (clip: IClip): MouseEventHandler<HTMLAnchorElement> =>
    async (e) => {
      if (!isSidePanel || clip.newTab) {
        return;
      }

      e.preventDefault();

      const tab = await getCurrentTab();

      if (!tab?.id) {
        return;
      }

      chrome.tabs.update(tab.id, { url: normalizeUrl(clip.value) });
    };

  const handleDelete = () => {
    deleteClip(clip.uuid);
  };

  if (isTransparencyMode && showSettings) {
    return (
      <ClipDialog clipId={clip.uuid} onDelete={handleDelete}>
        <Button variant="outline">
          <div className="py-4 flex flex-col">
            <span className="relative top-0 text-xs text-muted-foreground">{clip.title}</span>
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
        <span className="relative top-0 text-xs text-muted-foreground">{clip.title}</span>
        <span className="relative -top-1">{clip.value}</span>
      </Button>
    );
  }

  if (showSettings) {
    return (
      <ClipDialog clipId={clip.uuid} onDelete={handleDelete}>
        <Button variant="outline" className="flex space-x-2">
          {clip.asLink && <Link size="14" />}
          <span>{clip.title}</span>
          <Edit />
        </Button>
      </ClipDialog>
    );
  }

  if (clip.asLink) {
    return (
      <Button asChild>
        <a
          href={normalizeUrl(clip.value)}
          className="flex space-x-2"
          target={clip.newTab ? '_blank' : undefined}
          onClick={onAnchorClick(clip)}
          rel="noopener noreferrer">
          <Link size="14" />

          <span>{clip.title}</span>
        </a>
      </Button>
    );
  }
  return <Button onClick={onClick}>{clip.title}</Button>;
};
