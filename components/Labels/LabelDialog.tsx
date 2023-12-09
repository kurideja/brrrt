import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '../ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '../ui/form';
import { Input } from '../ui/input';
import { useToast } from '../ui/use-toast';
import { filteredLabelsAtom, labelAtomFamily, labelsAtom, type ILabel } from './state';

interface Props {
  title?: string;
  onCreated?: (label: ILabel) => void;
}

export const LabelDialog = (props: Props) => {
  const { title, onCreated } = props;
  const [filteredLabels, setFilteredLabels] = useAtom(filteredLabelsAtom);
  const [labels, setLabels] = useAtom(labelsAtom);
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const formSchema = useMemo(
    () =>
      z.object({
        title: z
          .string({
            required_error: 'This is a required field.',
          })
          .min(1)
          .refine(
            (title) =>
              filteredLabels
                .map(({ title }) => title?.toLocaleLowerCase())
                .every((existingTitle) => existingTitle !== title),
            {
              message: 'Label with this title already exists.',
            }
          ),
      }),
    [filteredLabels]
  );

  type FormValues = z.infer<typeof formSchema>;
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title,
    },
    mode: 'onSubmit',
  });

  const {
    formState: { isValid },
  } = form;

  const onSubmit = (data: FormValues) => {
    const { title = '' } = data;
    const uuid = nanoid();
    labelAtomFamily({ uuid, title });
    setLabels((prev) => [...prev, uuid]);
    onCreated && onCreated({ uuid, title });
    setOpen(false);
  };

  useEffect(() => form.setValue('title', title || ''), [form, title]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div>
        <DialogTrigger asChild>
          <Button variant="outline" onClick={() => setOpen(true)}>
            Create new label {title ? <strong className="font-bold">&nbsp;{title}</strong> : ''}
          </Button>
        </DialogTrigger>
      </div>
      <DialogContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Title" autoComplete="off" {...field} autoFocus />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={!isValid}>
                Add label
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
