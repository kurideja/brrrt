import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Provider, useAtom } from 'jotai';
import { Plus } from 'lucide-react';
import { nanoid } from 'nanoid';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { LabelSelector } from '../Labels/LabelSelector';
import { Button } from '../ui/button';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form';
import { Input } from '../ui/input';
import { useToast } from '../ui/use-toast';
import { clipAtomFamily, clipsAtom } from './state';

const formSchema = z.object({
  label: z.string(),
  value: z
    .string({
      required_error: 'required',
    })
    .min(1, '☝🏻 missing something here?'),
  labels: z.array(z.string()),
});

type FormValues = z.infer<typeof formSchema>;

export const ClipDialog = () => {
  const [clips, setClips] = useAtom(clipsAtom);
  const { toast } = useToast();
  const isToastShown = useRef(false);
  const [open, setOpen] = useState(false);
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      label: '',
      value: '',
      labels: [],
    },
    mode: 'all',
  });

  const {
    formState: { isValid },
    reset,
  } = form;

  const onSubmit = (data: FormValues) => {
    const uuid = nanoid();
    clipAtomFamily({ ...data, uuid, label: data.label || data.value });
    setClips([...clips, uuid]);
    setOpen(false);
    reset();
  };

  const onOpenChange = () => {
    reset();
    setOpen(false);
  };

  const onTriggerClick = async () => {
    const clipboardData = await navigator.clipboard.readText();
    form.setValue('value', clipboardData);
    form.trigger('label');
    setOpen(true);
  };

  const onLabelSelection = useCallback((labelIds: string[]) => {
    console.log('labels', labelIds);
  }, []);

  const initialLabels = useMemo(() => {
    return [];
  }, []);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <div>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className="px-2 border-none outline-border outline-dashed"
              onClick={onTriggerClick}>
              <Plus />
            </Button>
          </DialogTrigger>
        </div>
        <DialogContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="label"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Label</FormLabel>
                    <FormControl>
                      <Input placeholder="Label" autoComplete="off" {...field} autoFocus />
                    </FormControl>
                    <FormDescription>{"So what's so important about this?"}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Value</FormLabel>
                    <FormControl>
                      <Input placeholder="Value" autoComplete="off" {...field} />
                    </FormControl>
                    <FormDescription>
                      When you press clip, this is what will be pasted to your clipboard
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Provider>
                <LabelSelector onChange={onLabelSelection} initialValue={initialLabels} />
              </Provider>

              <Button type="submit" disabled={!isValid}>
                Add clip
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
};
