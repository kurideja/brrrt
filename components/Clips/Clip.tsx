import { animated, useSpring } from '@react-spring/web';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Edit, Link } from 'lucide-react';
import normalizeUrl from 'normalize-url';
import { useEffect, useRef, useState } from 'react';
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
  const { uuid, showContents: showContentFromProps } = props;
  const [_, copy] = useCopyToClipboard();
  const [, deleteClip] = useAtom(deleteClipAtom);
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });
  const containerRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLDivElement>(null);
  const clip = useAtomValue(clipAtomFamily({ uuid } as IClip));
  const [diff, setDiff] = useState(0);

  const showContents = showContentFromProps && clip.value !== clip.title;

  useEffect(() => {
    if (!containerRef.current || !valueRef.current) {
      return;
    }
    // If accessed directly in spring, ref widths can be wrong because of an ongoing animation
    setDiff(valueRef.current.scrollWidth - containerRef.current.clientWidth);
  }, [clip]);

  const [style] = useSpring(() => {
    if (diff === 0) {
      return;
    }

    const buttonPadding = 16;
    const paddingRight = diff < 0 ? diff - buttonPadding : diff + buttonPadding;

    return {
      config: {
        duration: 50,
      },
      from: { paddingRight: showContents ? buttonPadding : paddingRight },
      to: { paddingRight: showContents ? paddingRight : buttonPadding },
    };
  }, [showContents]);

  const onClick = () => {
    copy(clip.value);
    toast('Copied to clipboard', {
      description: clip.value,
    });
  };

  const onAnchorClick = async (e) => {
    if (!isSidePanel || clip.newTab) {
      return;
    }

    e.preventDefault();

    const tab = await getCurrentTab();

    if (!tab?.id) {
      return;
    }

    const tabParams = { url: normalizeUrl(clip.value) };

    if (clip.newTab) {
      chrome.tabs.create(tabParams);
    } else {
      chrome.tabs.update(tab.id, tabParams);
    }
  };

  const handleDelete = () => {
    deleteClip(clip.uuid);
  };

  const ClipValue = clip.asLink ? animated.a : animated.button;

  return (
    <div className="inline-flex items-center">
      <ClipValue
        style={style}
        className={cx(
          'h-10 px-4 py-2 text-sm font-medium bg-primary rounded-l-md transition-colors relative overflow-hidden',
          'bg-primary hover:bg-primary/90',
          'transition-all',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          'flex items-center',
          'cursor-copy',
          'after:absolute after:top-[8px] after:bottom-[8px] after:bg-muted-foreground after:w-[1px] after:right-0',
          'hover:after:top-0 hover:after:bottom-0',
          'hover:after:transition-all'
        )}
        href={clip.asLink ? clip.value : undefined}
        target={clip.newTab ? '_blank' : undefined}
        onClick={clip.asLink ? onAnchorClick : onClick}>
        {clip.asLink && <Link className={'text-primary-foreground mr-2'} size={16} />}
        <div className="relative" ref={containerRef}>
          <div
            className={cx(
              'transition-all',
              showContents
                ? 'relative -translate-y-2 text-muted-foreground'
                : 'translate-y-0 text-primary-foreground'
            )}>
            {clip.title}
          </div>

          <div
            ref={valueRef}
            className={cx(
              'text-primary-foreground -translate-y-3 absolute whitespace-nowrap max-w-full opacity-0 transition-all',
              showContents && 'opacity-100'
            )}>
            {clip.value}
          </div>
        </div>
      </ClipValue>
      <ClipDialog clipId={clip.uuid} onDelete={handleDelete}>
        <button className="w-10 h-10 inline-flex justify-center items-center bg-primary hover:bg-primary/90 rounded-r-md transition-colors text-muted-foreground hover:text-primary-foreground focus-visible:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          <Edit />
        </button>
      </ClipDialog>
    </div>
  );
};
