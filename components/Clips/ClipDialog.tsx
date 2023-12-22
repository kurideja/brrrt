import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAtom } from 'jotai';
import { Plus } from 'lucide-react';
import { nanoid } from 'nanoid';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { clipAtomFamily, clipsAtom, type IClip } from './state';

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

interface Props {
  clip?: IClip;
  children?: React.ReactElement;
}

export const ClipDialog = (props: Props) => {
  const { children, clip } = props;
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [clips, setClips] = useAtom(clipsAtom);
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

  useEffect(() => {
    if (!clip) {
      return;
    }

    form.reset();
    form.setValue('label', clip.label);
    form.setValue('value', clip.value);
    form.setValue('labels', clip.labels);
    setLabelIds(clip.labels);
    return () => {
      form.reset();
      setLabelIds([]);
    };
  }, [clip, form]);

  const onSubmit = (data: FormValues) => {
    if (clip) {
      clipAtomFamily({ ...clip, ...data, labels: labelIds });
    } else {
      const uuid = nanoid();
      clipAtomFamily({ ...data, label: data.label || data.value, labels: labelIds, uuid });
      setClips([...clips, uuid]);
    }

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
    setLabelIds(labelIds);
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
            {children ? (
              React.cloneElement(children, { onClick: onTriggerClick })
            ) : (
              <Button
                variant="outline"
                className="px-2 border-none outline-border outline-dashed"
                onClick={onTriggerClick}>
                <Plus />
              </Button>
            )}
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

              <LabelSelector onChange={onLabelSelection} initialValue={initialLabels} />

              <Button type="submit" disabled={!isValid}>
                {clip ? 'Save clip' : 'Add clip'}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
};
