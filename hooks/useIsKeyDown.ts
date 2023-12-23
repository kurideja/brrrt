import { useEffect, useState } from 'react';

export const useIsKeyDown = (expectedKey: KeyboardEvent['key']) => {
  const [isDown, setIsDown] = useState(false);

  useEffect(() => {
    const handleKeyDown = ({ key }) => {
      if (key === expectedKey) {
        setIsDown(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [expectedKey]);

  useEffect(() => {
    const onKeyUp = () => {
      setIsDown(false);
    };

    window.addEventListener('keyup', onKeyUp);

    return () => window.removeEventListener('keyup', onKeyUp);
  }, []);

  return isDown;
};
