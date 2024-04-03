import { useCanCaptureKeypress } from '@/hooks/useCanCaptureKeypress';
import { useIsTransparencyMode } from '@/hooks/useIsTransparencyMode';
import { cx } from 'class-variance-authority';
import { useAtomValue } from 'jotai';
import { useRef } from 'react';
import { useHover } from 'usehooks-ts';

import { globalStore, isSidePanelAtom } from '../state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { ClipList } from './ClipList';
import { clipsAtom, isTransparentClipAtom } from './state';

export const Clipboard = () => {
  const hoverRef = useRef<HTMLDivElement>(null);
  const isHover = useHover(hoverRef);
  const clips = useAtomValue(clipsAtom);
  const hasClips = clips.length > 0;
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });
  const canCaptureKeypress = useCanCaptureKeypress();
  const shouldShowTransparencyHint = canCaptureKeypress && hasClips && isHover && !isSidePanel;

  useIsTransparencyMode(hoverRef, isTransparentClipAtom);

  return (
    <Card ref={hoverRef}>
      {isSidePanel ? null : (
        <CardHeader>
          <CardTitle>Clip stash</CardTitle>
          {hasClips && (
            <CardDescription>
              <span
                className={cx(
                  shouldShowTransparencyHint ? 'opacity-1' : 'opacity-0',
                  'transition-opacity'
                )}>
                🔎 Press shift 🔍
              </span>
            </CardDescription>
          )}
        </CardHeader>
      )}

      <CardContent className={cx(isSidePanel && 'p-2', 'flex flex-col gap-4')}>
        <ClipList />
      </CardContent>
    </Card>
  );
};
