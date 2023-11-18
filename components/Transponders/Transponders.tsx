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

  useEffect(() => {
    if (isHover) {
      setIsTransparencyMode(true);
    } else {
      setIsTransparencyMode(false);
    }
  }, [isHover, setIsTransparencyMode]);

  return (
    <Card ref={hoverRef}>
      <CardHeader>
        <CardTitle>Transponders</CardTitle>
        <CardDescription className="">You know you are too lazy to type every time</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <TranspondersList />
      </CardContent>
    </Card>
  );
};
