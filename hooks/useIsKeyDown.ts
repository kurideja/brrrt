import { useEffect, useState } from 'react';

export const useIsKeyDown = (expectedKey: KeyboardEvent['key']) => {
  const [isDown, setIsDown] = useState(false);

  useEffect(() => {
    const handleKeyDown = ({ key }) => {
      if (key === expectedKey) {
        setIsDown(true);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [expectedKey]);

  useEffect(() => {
    const onKeyUp = () => {
      setIsDown(false);
    };

    document.addEventListener('keyup', onKeyUp);

    return () => document.removeEventListener('keyup', onKeyUp);
  }, []);

  return isDown;
};
