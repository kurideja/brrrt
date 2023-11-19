import { useIsKeyDown } from '@/hooks/useIsKeyDown';
import { useAtom } from 'jotai';
import { useEffect, useRef } from 'react';
import { useHover } from 'usehooks-ts';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { isTransparencyModeAtom } from './state';
import { TranspondersList } from './TranspondersList';

export const Transponders = () => {
  const hoverRef = useRef(null);
  const isHover = useHover(hoverRef);
  const [_, setIsTransparencyMode] = useAtom(isTransparencyModeAtom);

  const isTransparencyKeyPressed = useIsKeyDown('Shift');

  useEffect(() => {
    if (!isHover || !isTransparencyKeyPressed) {
      setIsTransparencyMode(false);
    }

    if (isHover && isTransparencyKeyPressed) {
      setIsTransparencyMode(true);
    }
  }, [isHover, isTransparencyKeyPressed, setIsTransparencyMode]);

  return (
    <Card ref={hoverRef}>
      <CardHeader>
        <CardTitle>Transponders</CardTitle>
        <CardDescription className="">
          {isHover
            ? '🔎 Press Shift for transparency mode 🔍'
            : 'You know you are too lazy to type every time'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <TranspondersList />
      </CardContent>
    </Card>
  );
};
