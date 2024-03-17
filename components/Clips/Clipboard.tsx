import { useCanCaptureKeypress } from '@/hooks/useCanCaptureKeypress';
import { useIsTransparencyMode } from '@/hooks/useIsTransparencyMode';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { useRef } from 'react';
import { useHover } from 'usehooks-ts';

import { globalStore, isSidePanelAtom } from '../state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Label } from '../ui/label';
import { Switch } from '../ui/switch';
import { ClipList } from './ClipList';
import { clipsAtom, isTransparentClipAtom, showClipSettingsAtom } from './state';

export const Clipboard = () => {
  const hoverRef = useRef<HTMLDivElement>(null);
  const isHover = useHover(hoverRef);
  const [, setShowSettings] = useAtom(showClipSettingsAtom);
  const clips = useAtomValue(clipsAtom);
  const hasClips = clips.length > 0;
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });
  const canCaptureKeypress = useCanCaptureKeypress();
  const shouldShowTransparencyHint = canCaptureKeypress && hasClips && isHover && !isSidePanel;

  useIsTransparencyMode(hoverRef, isTransparentClipAtom);

  const toggleSettings = () => {
    setShowSettings((prev) => !prev);
  };

  return (
    <Card ref={hoverRef}>
      {isSidePanel ? null : (
        <CardHeader>
          <CardTitle>Clip stash</CardTitle>
          {hasClips && (
            <CardDescription>
              <span className="flex items-center space-x-2">
                <Switch id="airplane-mode" onCheckedChange={toggleSettings} />
                <Label htmlFor="airplane-mode">Edit mode</Label>

                {shouldShowTransparencyHint && <span>🔎 Inspect with Shift 🔍</span>}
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
