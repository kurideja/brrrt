import { TagDialog } from '@/components/Tags/TagDialog';
import { TagGroupDialog } from '@/components/Tags/TagGroupDialog';
import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof TagDialog> = {
  component: TagGroupDialog,
};

export default meta;

type Story = StoryObj<typeof TagDialog>;

export const Primary: Story = {
  args: {
    open: true,
  },
};
