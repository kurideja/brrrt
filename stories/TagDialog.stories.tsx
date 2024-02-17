import { TagDialog } from '@/components/Tags/TagDialog';
import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof TagDialog> = {
  component: TagDialog,
};

export default meta;

type Story = StoryObj<typeof TagDialog>;

export const Primary: Story = {
  args: {
    open: true,
  },
};
