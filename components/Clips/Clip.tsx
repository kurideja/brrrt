import { animated, useSpring } from '@react-spring/web';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Edit } from 'lucide-react';
import normalizeUrl from 'normalize-url';
import { useRef, type MouseEventHandler } from 'react';
import { toast } from 'sonner';
import { useCopyToClipboard } from 'usehooks-ts';

import { globalStore, isSidePanelAtom } from '../state';
import { getCurrentTab } from '../TabUrl/utils';
import { ClipDialog } from './ClipDialog';
import { clipAtomFamily, deleteClipAtom, type IClip } from './state';

interface Props {
  uuid: IClip['uuid'];
  showContents?: boolean;
}

export const Clip = (props: Props) => {
  const { uuid, showContents } = props;
  const [_, copy] = useCopyToClipboard();
  const [, deleteClip] = useAtom(deleteClipAtom);
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);

  const [style] = useSpring(() => {
    if (!buttonRef.current || !valueRef.current) {
      return {};
    }

    const buttonWidth = buttonRef.current.clientWidth;
    const valueWidth = valueRef.current.scrollWidth;
    const diff = valueWidth - buttonWidth;
    const buttonPadding = 16;
    const paddingBuffer = 3 * buttonPadding;
    const paddingRight = diff < 0 ? diff - paddingBuffer : diff + paddingBuffer;

    return showContents
      ? {
          from: { paddingRight: buttonPadding },
          to: { paddingRight },
        }
      : {
          from: { paddingRight },
          to: { paddingRight: buttonPadding },
        };
  }, [showContents]);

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

  return (
    <div className="inline-flex items-center">
      <animated.button
        ref={buttonRef}
        style={style}
        className={cx(
          'h-10 px-4 py-2 text-sm font-medium border-r-[1px] border-slate-800 bg-primary rounded-l-md transition-colors relative overflow-hidden',
          'bg-primary hover:bg-primary/90',
          'transition-all',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
        )}
        onClick={onClick}>
        <div
          className={cx(
            'transition-all',
            showContents
              ? 'relative -translate-y-2 text-muted-foreground'
              : 'translate-y-0 text-primary-foreground'
          )}>
          {clip.title}
        </div>

        <span
          ref={valueRef}
          className={cx(
            'text-primary-foreground -translate-y-3 absolute whitespace-nowrap left-4 max-w-full opacity-0 transition-all',
            showContents && 'opacity-100'
          )}>
          {clip.value}
        </span>
      </animated.button>
      <ClipDialog clipId={clip.uuid} onDelete={handleDelete}>
        <button className="w-10 h-10 inline-flex justify-center items-center bg-primary hover:bg-primary/90 rounded-r-md transition-colors text-slate-700 hover:text-primary-foreground focus-visible:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          <Edit />
        </button>
      </ClipDialog>
    </div>
  );
};
