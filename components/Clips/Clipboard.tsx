import { useIsTransparencyMode } from '@/hooks/useIsTransparencyMode';
import { useRef } from 'react';
import { useHover } from 'usehooks-ts';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { ClipList } from './ClipList';
import { isTransparentClipAtom } from './state';

export const Clipboard = () => {
  const hoverRef = useRef<HTMLDivElement>(null);
  const isHover = useHover(hoverRef);
  useIsTransparencyMode(hoverRef, isTransparentClipAtom);

  return (
    <Card ref={hoverRef}>
      <CardHeader>
        <CardTitle>Clipboard</CardTitle>
        <CardDescription className="">
          {isHover
            ? '🔎 Press Shift for transparency mode 🔍'
            : 'You know you are too lazy to type every time'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ClipList />
      </CardContent>
    </Card>
  );
};
