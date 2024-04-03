import { Clip } from '@/components/Clips/Clip';
import { clipAtomFamily } from '@/components/Clips/state';
import { Toaster } from '@/components/ui/sonner';
import type { Meta } from '@storybook/react';
import { useAtom } from 'jotai';
import { useEffect } from 'react';

const meta: Meta<typeof Clip> = {
  component: Clip,
};

export default meta;

export const Default = (args) => {
  const [, setAtom] = useAtom(clipAtomFamily(args.clip));

  useEffect(() => {
    setAtom((prev) => ({ ...prev, ...args.clip }));
  }, [args.clip, setAtom]);

  return (
    <>
      <Clip uuid={args.clip.uuid} showContents={args.showContents} />
      <Toaster duration={1500} />
    </>
  );
};

Default.args = {
  showContents: false,
  clip: {
    uuid: '123',
    title: 'Some clip',
    value: 'This is the value',
    asLink: false,
    newTab: false,
  },
};

export const WithLink = Default.bind({});

WithLink.args = {
  showContents: false,
  clip: {
    uuid: '321',
    title: 'Some bookmark',
    value: 'https://brrrt.vercel.app/',
    asLink: true,
    newTab: true,
  },
};
