import { TagFormSchema, TagMatchingRuleSchema } from '@/components/Tags/schema';
import { TagRule } from '@/components/Tags/TagRule';
import { Form } from '@/components/ui/form';
import { DEFAULT } from '@/utils/zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/react';
import { useFieldArray, useForm } from 'react-hook-form';

const meta: Meta<typeof TagRule> = {
  component: TagRule,
};

export default meta;
type Story = StoryObj<typeof TagRule>;

export const Primary: Story = {
  render() {
    const Component = () => {
      const form = useForm<TagFormSchema>({
        resolver: zodResolver(TagFormSchema),
        defaultValues: {
          rules: [TagMatchingRuleSchema.parse(DEFAULT)],
        },
        mode: 'all',
      });

      const { fields } = useFieldArray({
        control: form.control,
        name: 'rules',
      });

      return (
        <Form {...form}>
          <form onSubmit={(e) => e.preventDefault()}>
            <TagRule form={form} field={fields[0]} index={0} />
          </form>
        </Form>
      );
    };

    return <Component />;
  },
  args: {},
};
