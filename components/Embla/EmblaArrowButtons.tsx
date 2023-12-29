import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { Button } from '../ui/button';

export const usePrevNextButtons = (emblaApi) => {
  const [prevBtnDisabled, setPrevBtnDisabled] = useState(true);
  const [nextBtnDisabled, setNextBtnDisabled] = useState(true);

  const onPrevButtonClick = useCallback(() => {
    if (!emblaApi) return;
    emblaApi.scrollPrev();
  }, [emblaApi]);

  const onNextButtonClick = useCallback(() => {
    if (!emblaApi) return;
    emblaApi.scrollNext();
  }, [emblaApi]);

  const onSelect = useCallback((emblaApi) => {
    setPrevBtnDisabled(!emblaApi.canScrollPrev());
    setNextBtnDisabled(!emblaApi.canScrollNext());
  }, []);

  useEffect(() => {
    if (!emblaApi) return;

    onSelect(emblaApi);
    emblaApi.on('reInit', onSelect);
    emblaApi.on('select', onSelect);
  }, [emblaApi, onSelect]);

  return {
    prevBtnDisabled,
    nextBtnDisabled,
    onPrevButtonClick,
    onNextButtonClick,
  };
};

export const PrevButton = (props) => {
  const { children, ...restProps } = props;

  return (
    <Button
      variant="ghost"
      type="button"
      {...restProps}
      className="z-10 shadow-[16px_0px_16px_0px_#00000012] disabled:shadow-none">
      <ChevronLeft />
      {children}
    </Button>
  );
};

export const NextButton = (props) => {
  const { children, ...restProps } = props;

  return (
    <Button
      variant="ghost"
      type="button"
      {...restProps}
      className="z-10 shadow-[-16px_0px_16px_0px_#00000012] disabled:shadow-none">
      <ChevronRight />
      {children}
    </Button>
  );
};
