import { useEffect, useState } from 'react';

function canCaptureKeypress() {
  if (!document.hasFocus()) {
    return false;
  }
  if (
    document.activeElement === (document as unknown as Element) ||
    document.contains(document.activeElement)
  ) {
    return true;
  }

  return false;
}

export const useCanCaptureKeypress = () => {
  const [canCapture, setCanCapture] = useState(false);

  useEffect(() => {
    const checkCapture = () => {
      setCanCapture(canCaptureKeypress());
    };

    checkCapture();

    window.addEventListener('focus', checkCapture);
    window.addEventListener('blur', checkCapture);

    return () => {
      window.removeEventListener('focus', checkCapture);
      window.removeEventListener('blur', checkCapture);
    };
  }, []);

  return canCapture;
};
