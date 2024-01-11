import { useIsTransparencyMode } from '@/hooks/useIsTransparencyMode';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useHover } from 'usehooks-ts';

import { globalStore, isSidePanelAtom } from '../state';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { ClipList } from './ClipList';
import { clipsAtom, isTransparentClipAtom, showClipSettingsAtom } from './state';

export const Clipboard = () => {
  const hoverRef = useRef<HTMLDivElement>(null);
  const isHover = useHover(hoverRef);
  const [showSettings, setShowSettings] = useAtom(showClipSettingsAtom);
  const clips = useAtomValue(clipsAtom);
  const hasClips = clips.length > 0;
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });

  const [isFocused, setIsFocused] = useState(false);
  const shouldShowTransparencyHint = isFocused && hasClips && isHover && !isSidePanel;

  useEffect(() => {
    setIsFocused(document.hasFocus());

    const onFocus = () => setIsFocused(true);
    const onBlur = () => setIsFocused(false);

    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useIsTransparencyMode(hoverRef, isTransparentClipAtom);

  const toggleSettings = () => {
    setShowSettings((prev) => !prev);
  };

  return (
    <Card ref={hoverRef}>
      {isSidePanel ? null : (
        <CardHeader>
          <CardTitle className="flex justify-between items-center">
            <div className="flex space-x-2 items-center">
              <span>Clipboard</span>

              {shouldShowTransparencyHint && (
                <span className="text-sm mt-2 text-muted-foreground">
                  🔎 Press Shift for transparency mode 🔍
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              onClick={toggleSettings}
              className={cx(showSettings && 'bg-slate-100', '-mr-4 px-2')}>
              <Settings className={cx(showSettings && '-rotate-90', 'transition-transform')} />
            </Button>
          </CardTitle>
        </CardHeader>
      )}

      <CardContent className={cx(isSidePanel && 'p-2', 'flex flex-col gap-4')}>
        <ClipList />
      </CardContent>
    </Card>
  );
};
