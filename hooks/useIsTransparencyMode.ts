import { useAtom, type PrimitiveAtom } from 'jotai';
import { useEffect, type RefObject } from 'react';
import { useHover } from 'usehooks-ts';

import { useIsKeyDown } from './useIsKeyDown';

export const useIsTransparencyMode = (
  ref: RefObject<HTMLElement>,
  atom: PrimitiveAtom<boolean>
) => {
  const [isTransparencyMode, setIsTransparencyMode] = useAtom(atom);
  const isTransparencyKeyPressed = useIsKeyDown('Shift');
  const isHover = useHover(ref);

  useEffect(() => {
    if (!isHover || !isTransparencyKeyPressed) {
      setIsTransparencyMode(false);
    }

    if (isHover && isTransparencyKeyPressed) {
      setIsTransparencyMode(true);
    }
  }, [isHover, isTransparencyKeyPressed, setIsTransparencyMode]);

  return isTransparencyMode;
};
