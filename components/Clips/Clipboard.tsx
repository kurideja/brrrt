import { useIsTransparencyMode } from '@/hooks/useIsTransparencyMode';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Settings } from 'lucide-react';
import { useRef } from 'react';
import { useHover } from 'usehooks-ts';

import { appConfigAtom, globalStore } from '../state';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { ClipList } from './ClipList';
import { clipsAtom, isTransparentClipAtom, showClipSettingsAtom } from './state';

export const Clipboard = () => {
  const hoverRef = useRef<HTMLDivElement>(null);
  const isHover = useHover(hoverRef);
  const [showSettings, setShowSettings] = useAtom(showClipSettingsAtom);
  const appConfig = useAtomValue(appConfigAtom, { store: globalStore });
  const clips = useAtomValue(clipsAtom);
  const hasClips = clips.length > 0;

  useIsTransparencyMode(hoverRef, isTransparentClipAtom);

  const toggleSettings = () => {
    setShowSettings((prev) => !prev);
  };

  return (
    <Card ref={hoverRef}>
      <CardHeader>
        <CardTitle className="flex justify-between items-center">
          <span>Clipboard</span>
          <Button
            variant="ghost"
            onClick={toggleSettings}
            className={cx(showSettings && 'bg-slate-100', '-mr-4 px-2')}>
            <Settings className={cx(showSettings && '-rotate-90', 'transition-transform')} />
          </Button>
        </CardTitle>
        <CardDescription className={cx(!isHover && hasClips && 'opacity-0')}>
          {appConfig.context === 'side-panel'
            ? '🔎 Click side panel and hold shift for transparency mode 🔍'
            : '🔎 Press Shift for transparency mode 🔍'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ClipList />
      </CardContent>
    </Card>
  );
};
