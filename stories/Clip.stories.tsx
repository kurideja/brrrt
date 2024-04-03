import { Clip } from '@/components/Clips/Clip';
import { clipAtomFamily } from '@/components/Clips/state';
import { Toaster } from '@/components/ui/sonner';
import type { Meta } from '@storybook/react';

const meta: Meta<typeof Clip> = {
  component: Clip,
};

export default meta;

export const Default = (args) => {
  const uuid = '1234';
  clipAtomFamily({
    uuid,
    title: 'Some clip',
    value: 'This is the value',
    asLink: false,
    newTab: false,
  });

  return (
    <>
      <Clip uuid={uuid} showContents={args.showContents} />
      <Toaster duration={1500} />
    </>
  );
};

Default.args = {
  showContents: false,
};
