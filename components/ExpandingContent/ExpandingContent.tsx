import { animated, useSpring } from '@react-spring/web';
import React, { useEffect, type PropsWithChildren } from 'react';

export const ExpandingContent = (props: PropsWithChildren) => {
  const { children } = props;
  const ref = React.useRef<HTMLDivElement>(null);
  const [widths, setWidths] = React.useState({ container: 0, content: 0 });

  useEffect(() => {
    if (ref.current) {
      setWidths({
        container: ref.current.clientWidth,
        content: ref.current.scrollWidth,
      });
    }
  }, []);

  const [style] = useSpring(() => {
    const diff = widths.content - widths.container;

    if (diff === 0) {
      return {};
    }

    const margin = 16;

    return {
      from: { paddingRight: 0 },
      to: { paddingRight: diff + margin },
      config: {
        duration: 500,
      },
    };
  }, [widths]);

  return (
    <animated.div ref={ref} style={style}>
      {children}
    </animated.div>
  );
};
